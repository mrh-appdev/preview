/**
 * FamCare client-side crypto helpers (Web Crypto API)
 * - PIN: PBKDF2-SHA-256 hash verification
 * - Export: AES-GCM passphrase encryption
 * - IndexedDB: AES-GCM envelope encryption when a session data key is unlocked
 */
(function (global) {
  "use strict";

  const te = new TextEncoder();
  const td = new TextDecoder();
  const PIN_ITERS = 310000;
  const EXPORT_ITERS = 310000;
  const IDB_ITERS = 310000;

  function b64encode(buf) {
    const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }
  function b64decode(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function randomBytes(n) {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return a;
  }

  async function pbkdf2Key(passphrase, salt, iterations, usages) {
    const base = await crypto.subtle.importKey(
      "raw",
      te.encode(String(passphrase)),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      usages
    );
  }

  async function pbkdf2Bits(passphrase, salt, iterations) {
    const base = await crypto.subtle.importKey(
      "raw",
      te.encode(String(passphrase)),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    return crypto.subtle.deriveBits(
      { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
      base,
      256
    );
  }

  /** @returns {Promise<{v:number,alg:string,iter:number,salt:string,hash:string}>} */
  async function hashPin(pin) {
    const salt = randomBytes(16);
    const bits = await pbkdf2Bits(pin, salt, PIN_ITERS);
    return {
      v: 1,
      alg: "PBKDF2-SHA256",
      iter: PIN_ITERS,
      salt: b64encode(salt),
      hash: b64encode(bits)
    };
  }

  /** Accepts legacy plaintext string or hash record */
  async function verifyPin(pin, stored) {
    if (stored == null || stored === "") return false;
    if (typeof stored === "string") {
      // Legacy plaintext migration path
      return stored === String(pin);
    }
    if (typeof stored !== "object" || !stored.salt || !stored.hash) return false;
    const salt = b64decode(stored.salt);
    const iter = stored.iter || PIN_ITERS;
    const bits = await pbkdf2Bits(pin, salt, iter);
    const got = b64encode(bits);
    // constant-time-ish compare
    const a = got;
    const b = stored.hash;
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  function isPinHashRecord(v) {
    return v && typeof v === "object" && v.v === 1 && typeof v.hash === "string" && typeof v.salt === "string";
  }

  // ---- Export encryption ----
  const EXPORT_MAGIC = "FAMCARE_ENC_V1";

  async function encryptJsonForExport(obj, passphrase) {
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const key = await pbkdf2Key(passphrase, salt, EXPORT_ITERS, ["encrypt"]);
    const plain = te.encode(JSON.stringify(obj));
    const cipher = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plain);
    return {
      magic: EXPORT_MAGIC,
      v: 1,
      alg: "AES-GCM-256",
      kdf: "PBKDF2-SHA256",
      iter: EXPORT_ITERS,
      salt: b64encode(salt),
      iv: b64encode(iv),
      ciphertext: b64encode(cipher)
    };
  }

  async function decryptJsonFromExport(payload, passphrase) {
    if (!payload || payload.magic !== EXPORT_MAGIC) {
      throw new Error("Not an encrypted FamCare backup");
    }
    const salt = b64decode(payload.salt);
    const iv = b64decode(payload.iv);
    const key = await pbkdf2Key(passphrase, salt, payload.iter || EXPORT_ITERS, ["decrypt"]);
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      key,
      b64decode(payload.ciphertext)
    );
    return JSON.parse(td.decode(plain));
  }

  function isEncryptedExport(obj) {
    return obj && obj.magic === EXPORT_MAGIC && obj.ciphertext;
  }

  // ---- IndexedDB field encryption (session DEK) ----
  let sessionDek = null; // CryptoKey in memory after unlock
  const IDB_WRAP = "FAMCARE_IDB_V1";

  async function unlockDataKeyFromPin(pin, wrappedRecord) {
    // wrappedRecord: { v, salt, iv, wrappedKey } or null → create new DEK
    if (!wrappedRecord || !wrappedRecord.wrappedKey) {
      const dek = await crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt", "decrypt"]
      );
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const wrapKey = await pbkdf2Key(pin, salt, IDB_ITERS, ["encrypt"]);
      const raw = await crypto.subtle.exportKey("raw", dek);
      const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrapKey, raw);
      sessionDek = dek;
      return {
        v: 1,
        salt: b64encode(salt),
        iv: b64encode(iv),
        wrappedKey: b64encode(wrapped),
        iter: IDB_ITERS
      };
    }
    const salt = b64decode(wrappedRecord.salt);
    const iv = b64decode(wrappedRecord.iv);
    const wrapKey = await pbkdf2Key(pin, salt, wrappedRecord.iter || IDB_ITERS, ["decrypt"]);
    const raw = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv },
      wrapKey,
      b64decode(wrappedRecord.wrappedKey)
    );
    sessionDek = await crypto.subtle.importKey("raw", raw, { name: "AES-GCM" }, true, [
      "encrypt",
      "decrypt"
    ]);
    return wrappedRecord;
  }

  async function rewrapDataKeyWithPin(newPin) {
    if (!sessionDek) {
      return unlockDataKeyFromPin(newPin, null);
    }
    const salt = randomBytes(16);
    const iv = randomBytes(12);
    const wrapKey = await pbkdf2Key(newPin, salt, IDB_ITERS, ["encrypt"]);
    const raw = await crypto.subtle.exportKey("raw", sessionDek);
    const wrapped = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, wrapKey, raw);
    return {
      v: 1,
      salt: b64encode(salt),
      iv: b64encode(iv),
      wrappedKey: b64encode(wrapped),
      iter: IDB_ITERS
    };
  }

  function lockDataKey() {
    sessionDek = null;
  }

  function hasDataKey() {
    return !!sessionDek;
  }

  function isIdbEnvelope(v) {
    return v && typeof v === "object" && v.__famcare_enc === IDB_WRAP && v.ct;
  }

  async function encryptForIdb(value) {
    if (!sessionDek) return value;
    if (isIdbEnvelope(value)) return value;
    const iv = randomBytes(12);
    const plain = te.encode(JSON.stringify({ d: value }));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, sessionDek, plain);
    return {
      __famcare_enc: IDB_WRAP,
      v: 1,
      iv: b64encode(iv),
      ct: b64encode(ct)
    };
  }

  async function decryptFromIdb(value) {
    if (!isIdbEnvelope(value)) return value;
    if (!sessionDek) {
      // Locked — return undefined rather than leaking structure? Callers expect data after unlock.
      throw new Error("DATA_LOCKED");
    }
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: b64decode(value.iv) },
      sessionDek,
      b64decode(value.ct)
    );
    const obj = JSON.parse(td.decode(plain));
    return obj.d;
  }

  /** Keys that must never appear in exports */
  const EXPORT_EXCLUDE_KEYS = new Set([
    "securityPin",
    "pin",
    "pinHash",
    "fam_health_pin",
    "fam_health_dek",
    "dataKeyWrap",
    "wrappedDek"
  ]);

  function scrubExportObject(obj) {
    if (!obj || typeof obj !== "object") return obj;
    const out = Array.isArray(obj) ? [] : {};
    for (const k of Object.keys(obj)) {
      if (EXPORT_EXCLUDE_KEYS.has(k)) continue;
      const v = obj[k];
      if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
        out[k] = scrubExportObject(v);
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  /** Random sync room code: 12 chars, unambiguous alphabet */
  function generateRoomCode(length) {
    const len = Math.max(12, length || 12);
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I
    const bytes = randomBytes(len);
    let s = "";
    for (let i = 0; i < len; i++) s += alphabet[bytes[i] % alphabet.length];
    // format XXXX-XXXX-XXXX for readability
    if (len === 12) return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
    return s;
  }

  function normalizeRoomCode(code) {
    return String(code || "").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  }

  global.FamCareCrypto = {
    hashPin,
    verifyPin,
    isPinHashRecord,
    encryptJsonForExport,
    decryptJsonFromExport,
    isEncryptedExport,
    unlockDataKeyFromPin,
    rewrapDataKeyWithPin,
    lockDataKey,
    hasDataKey,
    encryptForIdb,
    decryptFromIdb,
    isIdbEnvelope,
    scrubExportObject,
    generateRoomCode,
    normalizeRoomCode,
    EXPORT_MAGIC,
    PIN_ITERS
  };
})(typeof window !== "undefined" ? window : globalThis);
