/* CoreUI Liquid Glass Kit v4.4.0 — Zero-Dependency Runtime (ES2023+) */
(() => {
  const PALETTE_KEY = "coreui_lg_palette";
  const THEME_KEY = "coreui_lg_theme";
  const VALID_PALETTES = new Set(["indigo", "rouge", "slate", "moss", "apricot"]);
  const VALID_THEMES = new Set(["light", "dark"]);
  const VALID_LAYOUTS = new Set(["default", "editorial", "bento", "explore"]);

  const root = document.documentElement;
  let toastStack = null;
  let ariaLive = null;

  function ensureLiveRegion() {
    if (ariaLive && ariaLive.isConnected) return ariaLive;
    ariaLive = document.getElementById("lg-aria-live");
    if (!ariaLive) {
      ariaLive = document.createElement("div");
      ariaLive.id = "lg-aria-live";
      ariaLive.setAttribute("aria-live", "polite");
      ariaLive.style.cssText = "position:fixed;left:-9999px;width:1px;height:1px;overflow:hidden;";
      document.body?.appendChild(ariaLive);
    }
    return ariaLive;
  }

  function announce(message) {
    const el = ensureLiveRegion();
    if (!el) return;
    el.textContent = "";
    requestAnimationFrame(() => { el.textContent = String(message ?? ""); });
  }

  function ensureToastStack() {
    if (toastStack && toastStack.isConnected) return toastStack;
    toastStack = document.querySelector(".lg-toast-stack");
    if (!toastStack) {
      toastStack = document.createElement("div");
      toastStack.className = "lg-toast-stack";
      toastStack.setAttribute("aria-live", "polite");
      toastStack.style.cssText =
        "position:fixed;right:16px;bottom:16px;z-index:90;display:flex;flex-direction:column;gap:8px;max-width:min(360px,calc(100vw - 32px));";
      document.body?.appendChild(toastStack);
    }
    return toastStack;
  }

  function applyThemeState({ palette, theme, layout } = {}) {
    if (palette && VALID_PALETTES.has(palette)) {
      root.dataset.palette = palette;
      try { localStorage.setItem(PALETTE_KEY, palette); } catch (_) {}
    }
    if (layout && VALID_LAYOUTS.has(layout)) { root.dataset.layout = layout; try { localStorage.setItem("coreui_lg_layout", layout); } catch (_) {} }
    if (theme && VALID_THEMES.has(theme)) {
      root.dataset.theme = theme;
      try { localStorage.setItem(THEME_KEY, theme); } catch (_) {}
    }
    const currentPalette = VALID_PALETTES.has(root.dataset.palette) ? root.dataset.palette : "indigo";
    const currentTheme = VALID_THEMES.has(root.dataset.theme) ? root.dataset.theme : "light";
    root.dataset.palette = currentPalette;
    root.dataset.theme = currentTheme;
    announce(`Theme: ${currentPalette} ${currentTheme}`);
    return { palette: currentPalette, theme: currentTheme };
  }

  function toast(message, { onUndo, undoLabel = "Undo", timeout = 5000 } = {}) {
    const stack = ensureToastStack();
    if (!stack) return null;
    while (stack.children.length >= 3) stack.firstElementChild.remove();

    const item = document.createElement("div");
    item.className = "lg-toast lg-glass";
    item.setAttribute("role", "status");

    const text = document.createElement("span");
    text.textContent = String(message ?? "");
    item.appendChild(text);

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      window.clearTimeout(timer);
      item.remove();
    };
    const timer = window.setTimeout(dismiss, Math.max(1000, Number(timeout) || 5000));

    if (typeof onUndo === "function") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lg-btn";
      btn.textContent = undoLabel;
      btn.addEventListener("click", () => { dismiss(); onUndo(); announce("Action undone"); });
      item.appendChild(btn);
    }

    stack.appendChild(item);
    announce(message);
    return { dismiss };
  }

  async function registerSW(scriptUrl = "./sw.js", options = {}) {
    if (!("serviceWorker" in navigator)) return null;
    try { return await navigator.serviceWorker.register(scriptUrl, options); }
    catch (err) { announce("Service Worker registration failed"); throw err; }
  }

  const IDB = (() => {
    const DEFAULT_DB = "coreui_lg_db";
    const DEFAULT_STORE = "kv";
    function open(dbName = DEFAULT_DB, version = 1, storeName = DEFAULT_STORE) {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(dbName, version);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName, { keyPath: "key" });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    async function withStore(mode, fn, { dbName = DEFAULT_DB, version = 1, storeName = DEFAULT_STORE } = {}) {
      const db = await open(dbName, version, storeName);
      return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        let result;
        try { result = fn(store); } catch (err) { reject(err); return; }
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction aborted"));
      });
    }
    function promisifyRequest(req) {
      return new Promise((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return {
      open,
      async set(key, value, opts) { return withStore("readwrite", (s) => s.put({ key, value, updatedAt: Date.now() }), opts); },
      async get(key, opts) {
        let record;
        await withStore("readonly", async (s) => { record = await promisifyRequest(s.get(key)); }, opts);
        return record ? record.value : undefined;
      },
      async del(key, opts) { return withStore("readwrite", (s) => s.delete(key), opts); },
      async clear(opts) { return withStore("readwrite", (s) => s.clear(), opts); }
    };
  })();

  const Crypto = (() => {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const toBase64 = (bytes) => {
      let binary = "";
      const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
      for (let i = 0; i < arr.length; i += 1) binary += String.fromCharCode(arr[i]);
      return btoa(binary);
    };
    const fromBase64 = (b64) => {
      const binary = atob(b64);
      const out = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
      return out;
    };
    const timingSafeEqual = (a, b) => {
      if (a.length !== b.length) return false;
      let diff = 0;
      for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
      return diff === 0;
    };
    async function deriveAesKey(passphrase, saltBytes, iterations = 210000) {
      const baseKey = await crypto.subtle.importKey("raw", encoder.encode(String(passphrase)), "PBKDF2", false, ["deriveKey"]);
      return crypto.subtle.deriveKey(
        { name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" },
        baseKey, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
      );
    }
    async function hashPIN(pin, { salt, iterations = 210000 } = {}) {
      const saltBytes = salt ? (typeof salt === "string" ? fromBase64(salt) : new Uint8Array(salt)) : crypto.getRandomValues(new Uint8Array(16));
      const keyMaterial = await crypto.subtle.importKey("raw", encoder.encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
      const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: saltBytes, iterations, hash: "SHA-256" }, keyMaterial, 256);
      return { algorithm: "PBKDF2-SHA256", iterations, salt: toBase64(saltBytes), hash: toBase64(new Uint8Array(bits)) };
    }
    async function verifyPIN(pin, record) {
      if (!record?.salt || !record?.hash) return false;
      const computed = await hashPIN(pin, { salt: record.salt, iterations: record.iterations || 210000 });
      return timingSafeEqual(fromBase64(computed.hash), fromBase64(record.hash));
    }
    async function exportEncrypted(payload, passphrase, { iterations = 210000 } = {}) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveAesKey(passphrase, salt, iterations);
      const cipherBuffer = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoder.encode(JSON.stringify(payload)));
      return JSON.stringify({ v: 1, alg: "AES-GCM", kdf: "PBKDF2-SHA256", iterations, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(cipherBuffer)) });
    }
    async function importEncrypted(bundleJson, passphrase) {
      const bundle = typeof bundleJson === "string" ? JSON.parse(bundleJson) : bundleJson;
      if (!bundle || bundle.alg !== "AES-GCM" || !bundle.salt || !bundle.iv || !bundle.data) throw new Error("Invalid AES-GCM bundle format");
      const key = await deriveAesKey(passphrase, fromBase64(bundle.salt), bundle.iterations || 210000);
      const plainBuffer = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(bundle.iv) }, key, fromBase64(bundle.data));
      return JSON.parse(decoder.decode(plainBuffer));
    }
    return { hashPIN, verifyPIN, exportEncrypted, importEncrypted };
  })();

  const initialPalette = (() => { try { return localStorage.getItem(PALETTE_KEY); } catch (_) { return null; } })();
  const initialTheme = (() => { try { return localStorage.getItem(THEME_KEY); } catch (_) { return null; } })();
  applyThemeState({ palette: initialPalette || root.dataset.palette || "indigo", theme: initialTheme || root.dataset.theme || "light" });

  window.CoreUIKit = Object.freeze({ version: "4.4.0", applyThemeState, announce, toast, registerSW, IDB, Crypto });
})();
