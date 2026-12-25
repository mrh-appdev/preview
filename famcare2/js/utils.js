(function () {
  'use strict';

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function uid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function localDate(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function toLocalInput(d) {
    d = d || new Date();
    return localDate(d) + 'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function fromLocalInput(str) {
    if (!str) return new Date();
    const parts = str.split('T');
    const dateParts = parts[0].split('-').map(Number);
    const timeParts = (parts[1] || '00:00').split(':').map(Number);
    return new Date(dateParts[0], dateParts[1] - 1, dateParts[2], timeParts[0] || 0, timeParts[1] || 0);
  }

  function hasValidTemp(v) {
    const n = parseFloat(v);
    return !isNaN(n) && n >= 30 && n <= 45;
  }

  function tempLevel(celsius) {
    const t = parseFloat(celsius);
    if (isNaN(t)) return 'unknown';
    if (t < 36.0) return 'low';
    if (t < 37.5) return 'normal';
    if (t < 38.5) return 'mild';
    return 'high';
  }

  function greetKey() {
    const h = new Date().getHours();
    if (h < 12) return 'greet.morning';
    if (h < 18) return 'greet.afternoon';
    return 'greet.evening';
  }

  function todayLabel() {
    const d = new Date();
    const daysZh = ['日', '一', '二', '三', '四', '五', '六'];
    const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const lang = (window.FamCare && window.FamCare.i18n && window.FamCare.i18n.current) || 'zh';
    if (lang === 'en') {
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + daysEn[d.getDay()];
    }
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 星期' + daysZh[d.getDay()];
  }

  function formatTemp(tempC, unit) {
    if (tempC == null) return '';
    const c = parseFloat(tempC);
    if (isNaN(c)) return '';
    if (unit === 'F') return (c * 9 / 5 + 32).toFixed(1) + '°F';
    return c.toFixed(1) + '°C';
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.utils = {
    pad2: pad2,
    uid: uid,
    localDate: localDate,
    toLocalInput: toLocalInput,
    fromLocalInput: fromLocalInput,
    hasValidTemp: hasValidTemp,
    tempLevel: tempLevel,
    greetKey: greetKey,
    todayLabel: todayLabel,
    escapeHtml: escapeHtml,
    formatTemp: formatTemp
  };
})();
