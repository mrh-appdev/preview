/* js/illustrations.js — inline SVG flat illustrations */
(function () {
  'use strict';

  function svg(body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">' + body + '</svg>';
  }

  function node(html) {
    const wrap = document.createElement('div');
    wrap.className = 'fc-illustration';
    wrap.innerHTML = html;
    return wrap;
  }

  function cloud(color) {
    const c = color || '#D8ECFF';
    return svg(
      '<ellipse cx="48" cy="68" rx="28" ry="18" fill="' + c + '"/>' +
      '<ellipse cx="70" cy="62" rx="24" ry="16" fill="' + c + '"/>' +
      '<ellipse cx="58" cy="54" rx="18" ry="14" fill="#fff"/>' +
      '<ellipse cx="40" cy="60" rx="14" ry="12" fill="#fff"/>'
    );
  }

  function sun(color) {
    const c = color || '#FFE8A3';
    return svg(
      '<circle cx="60" cy="60" r="22" fill="' + c + '"/>' +
      '<g stroke="#F5C84C" stroke-width="4" stroke-linecap="round">' +
      '<line x1="60" y1="18" x2="60" y2="28"/><line x1="60" y1="92" x2="60" y2="102"/>' +
      '<line x1="18" y1="60" x2="28" y2="60"/><line x1="92" y1="60" x2="102" y2="60"/>' +
      '<line x1="30" y1="30" x2="37" y2="37"/><line x1="83" y1="83" x2="90" y2="90"/>' +
      '<line x1="90" y1="30" x2="83" y2="37"/><line x1="37" y1="83" x2="30" y2="90"/>' +
      '</g>'
    );
  }

  function bottle(color) {
    const c = color || '#D9F2E6';
    return svg(
      '<rect x="46" y="18" width="28" height="14" rx="4" fill="#E7DDFF"/>' +
      '<rect x="42" y="30" width="36" height="12" rx="4" fill="#FFD6E0"/>' +
      '<path d="M42 42h36v48a12 12 0 0 1-12 12H54a12 12 0 0 1-12-12V42z" fill="' + c + '"/>' +
      '<rect x="50" y="52" width="20" height="28" rx="4" fill="rgba(255,255,255,0.55)"/>'
    );
  }

  function moon(color) {
    const c = color || '#E7DDFF';
    return svg(
      '<path d="M70 22a38 38 0 1 0 28 56 30 30 0 1 1-28-56z" fill="' + c + '"/>' +
      '<circle cx="78" cy="40" r="3" fill="#FFE8A3"/>' +
      '<circle cx="88" cy="56" r="2" fill="#FFE8A3"/>'
    );
  }

  function star(color) {
    const c = color || '#FFE8A3';
    return svg(
      '<path d="M60 16l10 28h30l-24 18 9 28-25-18-25 18 9-28-24-18h30z" fill="' + c + '"/>'
    );
  }

  function thermometer(color) {
    const c = color || '#FFD6E0';
    return svg(
      '<rect x="52" y="18" width="16" height="58" rx="8" fill="#D8ECFF"/>' +
      '<rect x="56" y="28" width="8" height="40" rx="4" fill="' + c + '"/>' +
      '<circle cx="60" cy="88" r="16" fill="' + c + '"/>' +
      '<circle cx="60" cy="88" r="8" fill="#fff"/>'
    );
  }

  function baby(color) {
    const c = color || '#FFD6E0';
    return svg(
      '<circle cx="60" cy="42" r="22" fill="' + c + '"/>' +
      '<circle cx="52" cy="40" r="2.5" fill="#2B2A35"/>' +
      '<circle cx="68" cy="40" r="2.5" fill="#2B2A35"/>' +
      '<path d="M52 50c4 4 12 4 16 0" stroke="#2B2A35" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="60" cy="88" rx="28" ry="20" fill="#D8ECFF"/>' +
      '<circle cx="38" cy="48" r="6" fill="' + c + '"/>' +
      '<circle cx="82" cy="48" r="6" fill="' + c + '"/>'
    );
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.illustrations = {
    cloud: cloud,
    sun: sun,
    bottle: bottle,
    moon: moon,
    star: star,
    thermometer: thermometer,
    baby: baby,
    node: node
  };
})();
