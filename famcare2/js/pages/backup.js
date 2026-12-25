/* js/pages/backup.js */
(function () {
  'use strict';

  function t(k) { return FamCare.i18n.t(k); }

  function deepClone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  function stripSensitive(state) {
    const data = deepClone(state);
    if (data.settings) {
      delete data.settings.pinHash;
      delete data.settings.pinSalt;
    }
    return data;
  }

  function downloadJson(filename, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function countSummary(data) {
    return {
      family: (data.family || []).length,
      cases: (data.cases || []).length,
      meds: (data.meds || []).length,
      logs: (data.logs || []).length,
      care: (data.care || []).length,
      moods: (data.moods || []).length,
      vaccines: (data.vaccines || []).length
    };
  }

  function mergeById(localArr, importArr) {
    const map = {};
    (localArr || []).forEach(function (item) {
      if (item && item.id) map[item.id] = item;
    });
    (importArr || []).forEach(function (item) {
      if (!item || !item.id) return;
      if (!map[item.id]) map[item.id] = item;
    });
    return Object.keys(map).map(function (k) { return map[k]; });
  }

  function applyImport(imported, mode) {
    FamCare.store.update(function (s) {
      if (mode === 'replace') {
        const clean = stripSensitive(imported);
        s.family = clean.family || [];
        s.cases = clean.cases || [];
        s.logs = clean.logs || [];
        s.meds = clean.meds || [];
        s.care = clean.care || [];
        s.moods = clean.moods || [];
        s.vaccines = clean.vaccines || [];
        s.goals = clean.goals || {};
        if (clean.settings) {
          s.settings = Object.assign({}, s.settings, clean.settings);
          delete s.settings.pinHash;
        }
      } else {
        s.family = mergeById(s.family, imported.family);
        s.cases = mergeById(s.cases, imported.cases);
        s.logs = mergeById(s.logs, imported.logs);
        s.meds = mergeById(s.meds, imported.meds);
        s.care = mergeById(s.care, imported.care);
        s.moods = mergeById(s.moods, imported.moods);
        s.vaccines = mergeById(s.vaccines, imported.vaccines);
      }
    });
  }

  function showPreview(data, onDone) {
    const sum = countSummary(data);
    const body = document.createElement('div');
    body.className = 'fc-field';
    const lines = [
      t('backup.preview.family') + ': ' + sum.family,
      t('backup.preview.cases') + ': ' + sum.cases,
      t('backup.preview.meds') + ': ' + sum.meds,
      t('backup.preview.logs') + ': ' + sum.logs,
      t('backup.preview.care') + ': ' + sum.care,
      t('backup.preview.moods') + ': ' + sum.moods,
      t('backup.preview.vaccines') + ': ' + sum.vaccines
    ];
    lines.forEach(function (line) {
      const p = document.createElement('p');
      p.className = 'fc-page-sub';
      p.textContent = line;
      body.appendChild(p);
    });
    CoreUIKit.modal.open({
      title: t('backup.previewTitle'),
      body: body,
      actions: [
        { label: t('common.cancel'), close: true },
        {
          label: t('backup.merge'),
          close: true,
          onClick: function () {
            applyImport(data, 'merge');
            CoreUIKit.toast(t('backup.imported'));
            if (onDone) onDone();
          }
        },
        {
          label: t('backup.replace'),
          primary: true,
          close: true,
          onClick: function () {
            applyImport(data, 'replace');
            CoreUIKit.toast(t('backup.imported'));
            if (onDone) onDone();
          }
        }
      ]
    });
  }

  function openExport() {
    const body = document.createElement('div');
    body.className = 'fc-field';
    const p = document.createElement('p');
    p.textContent = t('backup.exportHint');
    body.appendChild(p);

    const passWrap = document.createElement('div');
    passWrap.className = 'fc-field';
    passWrap.hidden = true;
    const passLabel = document.createElement('label');
    passLabel.className = 'fc-label';
    passLabel.textContent = t('backup.passphrase');
    const passInput = document.createElement('input');
    passInput.type = 'password';
    passInput.className = 'fc-input';
    passWrap.appendChild(passLabel);
    passWrap.appendChild(passInput);
    body.appendChild(passWrap);

    let mode = 'plain';
    const chipRow = document.createElement('div');
    chipRow.className = 'lg-chip-group';
    [['plain', t('backup.plain')], ['encrypted', t('backup.encrypted')]].forEach(function (pair) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = 'lg-chip' + (pair[0] === mode ? ' is-active' : '');
      c.textContent = pair[1];
      c.addEventListener('click', function () {
        mode = pair[0];
        chipRow.querySelectorAll('.lg-chip').forEach(function (x) {
          x.classList.toggle('is-active', x === c);
        });
        passWrap.hidden = mode !== 'encrypted';
      });
      chipRow.appendChild(c);
    });
    body.insertBefore(chipRow, passWrap);

    CoreUIKit.modal.open({
      title: t('backup.export'),
      body: body,
      actions: [
        { label: t('common.cancel'), close: true },
        {
          label: t('backup.download'),
          primary: true,
          close: true,
          onClick: function () {
            const payload = {
              format: 'famcare-backup',
              version: 1,
              exportedAt: new Date().toISOString(),
              data: stripSensitive(FamCare.store.get())
            };
            const stamp = FamCare.utils.localDate();
            if (mode === 'plain') {
              downloadJson('famcare-backup-' + stamp + '.json', JSON.stringify(payload, null, 2));
              CoreUIKit.toast(t('backup.exported'));
            } else {
              const pass = passInput.value;
              if (!pass || pass.length < 4) {
                CoreUIKit.toast(t('backup.passNeeded'));
                return;
              }
              CoreUIKit.Crypto.exportEncrypted(payload, pass).then(function (json) {
                downloadJson('famcare-backup-' + stamp + '-enc.json', json);
                CoreUIKit.toast(t('backup.exported'));
              }).catch(function () {
                CoreUIKit.toast(t('backup.encryptFail'));
              });
            }
          }
        }
      ]
    });
  }

  function openImport() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    document.body.appendChild(input);
    input.addEventListener('change', function () {
      const file = input.files && input.files[0];
      input.remove();
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function () {
        const text = String(reader.result || '');
        let parsed;
        try {
          parsed = JSON.parse(text);
        } catch (_) {
          CoreUIKit.toast(t('backup.invalidFile'));
          return;
        }
        const isEnc = parsed && (parsed.alg === 'AES-GCM' || parsed.v != null && parsed.data && parsed.salt);
        if (isEnc) {
          const body = document.createElement('div');
          body.className = 'fc-field';
          const lbl = document.createElement('label');
          lbl.className = 'fc-label';
          lbl.textContent = t('backup.passphrase');
          const pass = document.createElement('input');
          pass.type = 'password';
          pass.className = 'fc-input';
          body.appendChild(lbl);
          body.appendChild(pass);
          CoreUIKit.modal.open({
            title: t('backup.import'),
            body: body,
            actions: [
              { label: t('common.cancel'), close: true },
              {
                label: t('backup.decrypt'),
                primary: true,
                close: true,
                onClick: function () {
                  CoreUIKit.Crypto.importEncrypted(text, pass.value).then(function (obj) {
                    const data = obj && obj.data ? obj.data : obj;
                    showPreview(data);
                  }).catch(function () {
                    CoreUIKit.toast(t('backup.decryptFail'));
                  });
                }
              }
            ]
          });
        } else {
          const data = parsed.format === 'famcare-backup' && parsed.data ? parsed.data : parsed;
          showPreview(data);
        }
      };
      reader.readAsText(file);
    });
    input.click();
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.pages = window.FamCare.pages || {};
  window.FamCare.pages.backup = { openExport: openExport, openImport: openImport };
})();
