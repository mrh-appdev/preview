/* ==========================================================================
   PocketCards — Settings & Encrypted Backup View
   ========================================================================== */

import { decryptBackup, downloadFile, encryptBackup } from '../crypto.js';
import { escapeHtml, store } from '../store.js';
import { showToast } from '../components/toast.js';

export function renderSettings(container) {
  const { settings, items, projects, flows } = store.state;

  container.innerHTML = `
    <div class="page-scroll">
      <div class="page-inner">
        <header class="page-header">
          <div>
            <h1 class="page-title">Settings</h1>
            <p class="page-subtitle">Local-first preferences, encrypted backups, and keyboard shortcuts.</p>
          </div>
        </header>

        <section class="settings-card" aria-label="Appearance & Workspace">
          <h2 style="font-size:16px;font-weight:650">Appearance & Workspace</h2>

          <div class="settings-row">
            <div>
              <div style="font-weight:600;font-size:14px">Theme</div>
              <div style="font-size:12px;color:var(--text-3)">First-class light and dark precision surfaces</div>
            </div>
            <select class="select" id="set-theme" aria-label="Theme">
              <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Light</option>
              <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>Dark</option>
            </select>
          </div>

          <div class="settings-row">
            <div>
              <div style="font-weight:600;font-size:14px">Optional card cover images</div>
              <div style="font-size:12px;color:var(--text-3)">Default off for maximum scanning density</div>
            </div>
            <input type="checkbox" id="set-covers" ${settings.showCovers ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--accent)" />
          </div>

          <div class="settings-row">
            <div>
              <div style="font-weight:600;font-size:14px">Workspace label</div>
              <div style="font-size:12px;color:var(--text-3)">Displayed in sidebar footer</div>
            </div>
            <input type="text" class="input" id="set-profile-name" value="${escapeHtml(settings.profileName || 'Local Workspace')}" />
          </div>
        </section>

        <section class="settings-card" aria-label="Encrypted Backup & Restore">
          <h2 style="font-size:16px;font-weight:650">Local Data & Encrypted Backup</h2>
          <p style="font-size:13px;color:var(--text-2)">
            Currently storing <strong>${items.length}</strong> items, <strong>${projects.length}</strong> projects, and <strong>${flows.length}</strong> flows in IndexedDB.
          </p>

          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" id="set-enc-export">Export Encrypted (.pcbak)</button>
            <button type="button" class="btn" id="set-enc-import">Restore Encrypted (.pcbak)</button>
            <button type="button" class="btn" id="set-json-export">Export Plain JSON</button>
            <button type="button" class="btn btn-danger" id="set-reset-seed" style="margin-left:auto">Reset Demo Data</button>
          </div>
          <input type="file" id="set-file-input" accept=".pcbak,.json" hidden />
        </section>

        <section class="settings-card" aria-label="Keyboard Shortcuts">
          <h2 style="font-size:16px;font-weight:650">Keyboard Shortcuts</h2>
          <div class="shortcut-grid">
            <div class="shortcut-item"><span>Command Palette</span><kbd class="shortcut-kbd">⌘ / Ctrl + K</kbd></div>
            <div class="shortcut-item"><span>Quick Create</span><kbd class="shortcut-kbd">⌘ / Ctrl + M</kbd></div>
            <div class="shortcut-item"><span>Go to Home</span><kbd class="shortcut-kbd">G then H</kbd></div>
            <div class="shortcut-item"><span>Go to Workspace</span><kbd class="shortcut-kbd">G then W</kbd></div>
            <div class="shortcut-item"><span>Go to Flows</span><kbd class="shortcut-kbd">G then F</kbd></div>
            <div class="shortcut-item"><span>Slash Commands</span><kbd class="shortcut-kbd">/ in Note</kbd></div>
          </div>
        </section>
      </div>
    </div>
  `;

  container.querySelector('#set-theme')?.addEventListener('change', (e) => {
    store.updateSettings({ theme: e.target.value });
  });

  container.querySelector('#set-covers')?.addEventListener('change', (e) => {
    store.updateSettings({ showCovers: e.target.checked });
    showToast(e.target.checked ? 'Cover images enabled' : 'Cover images hidden');
  });

  container.querySelector('#set-profile-name')?.addEventListener('change', (e) => {
    store.updateSettings({ profileName: e.target.value.trim() || 'Local Workspace' });
  });

  container.querySelector('#set-enc-export')?.addEventListener('click', async () => {
    const pass = prompt('Enter a passphrase to encrypt this backup (min 4 chars):');
    if (!pass) return;
    try {
      const payload = await encryptBackup(store.exportState(), pass);
      downloadFile(`pocketcards-backup-${new Date().toISOString().slice(0, 10)}.pcbak`, payload);
      showToast('Encrypted backup exported');
    } catch (err) {
      showToast(err.message || 'Export failed');
    }
  });

  const fileInput = container.querySelector('#set-file-input');
  container.querySelector('#set-enc-import')?.addEventListener('click', () => {
    fileInput?.click();
  });

  fileInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    try {
      const parsed = JSON.parse(text);
      if (parsed.format === 'pocketcards-encrypted-v1') {
        const pass = prompt('Enter backup passphrase:');
        if (!pass) return;
        const data = await decryptBackup(text, pass);
        await store.importState(data);
      } else {
        await store.importState(parsed);
      }
      showToast('Backup restored successfully');
    } catch (err) {
      showToast('Restore failed: ' + (err.message || 'Invalid passphrase or file'));
    }
    fileInput.value = '';
  });

  container.querySelector('#set-json-export')?.addEventListener('click', () => {
    downloadFile(
      `pocketcards-export-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(store.exportState(), null, 2)
    );
    showToast('JSON exported');
  });

  container.querySelector('#set-reset-seed')?.addEventListener('click', async () => {
    if (!confirm('Reset all local data to initial sample items?')) return;
    await store.resetToSeed();
    showToast('Reset to sample data');
  });
}
