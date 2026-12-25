/* js/illustrations.js — flat pastel inline SVG */
(function () {
  'use strict';

  function svg(body) {
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" aria-hidden="true">' + body + '</svg>';
  }

  function cloud(color) {
    const c = color || '#B8D9F5';
    return svg(
      '<ellipse cx="46" cy="70" rx="30" ry="20" fill="' + c + '"/>' +
      '<ellipse cx="72" cy="64" rx="26" ry="18" fill="' + c + '"/>' +
      '<ellipse cx="58" cy="54" rx="20" ry="16" fill="#E8F4FC"/>' +
      '<circle cx="50" cy="62" r="3" fill="#2B2A35"/>' +
      '<circle cx="66" cy="62" r="3" fill="#2B2A35"/>' +
      '<path d="M52 72c4 5 12 5 16 0" stroke="#2B2A35" stroke-width="2.5" fill="none" stroke-linecap="round"/>'
    );
  }

  function sun(color) {
    const c = color || '#FFE08A';
    return svg(
      '<circle cx="60" cy="60" r="24" fill="' + c + '"/>' +
      '<g stroke="#F0C44C" stroke-width="5" stroke-linecap="round">' +
      '<line x1="60" y1="14" x2="60" y2="26"/><line x1="60" y1="94" x2="60" y2="106"/>' +
      '<line x1="14" y1="60" x2="26" y2="60"/><line x1="94" y1="60" x2="106" y2="60"/>' +
      '<line x1="28" y1="28" x2="36" y2="36"/><line x1="84" y1="84" x2="92" y2="92"/>' +
      '<line x1="92" y1="28" x2="84" y2="36"/><line x1="36" y1="84" x2="28" y2="92"/>' +
      '</g>'
    );
  }

  function bottle(color) {
    const c = color || '#C8EBD9';
    return svg(
      '<rect x="48" y="14" width="24" height="12" rx="4" fill="#E7DDFF"/>' +
      '<rect x="44" y="26" width="32" height="10" rx="3" fill="#FFD6E0"/>' +
      '<path d="M44 36h32v50a14 14 0 0 1-14 14H58a14 14 0 0 1-14-14V36z" fill="' + c + '"/>' +
      '<rect x="52" y="48" width="16" height="30" rx="4" fill="rgba(255,255,255,0.55)"/>'
    );
  }

  function moon(color) {
    const c = color || '#E7DDFF';
    return svg(
      '<path d="M72 20a40 40 0 1 0 26 58 32 32 0 1 1-26-58z" fill="' + c + '"/>' +
      '<circle cx="80" cy="40" r="3" fill="#FFE8A3"/>' +
      '<circle cx="92" cy="58" r="2" fill="#FFE8A3"/>'
    );
  }

  function stars(color) {
    const c = color || '#FFE8A3';
    return svg(
      '<path d="M40 28l6 16h17l-14 10 5 16-14-10-14 10 5-16-14-10h17z" fill="' + c + '"/>' +
      '<path d="M88 54l4 11h12l-10 7 4 11-10-7-10 7 4-11-10-7h12z" fill="#FFD6E0"/>' +
      '<path d="M70 20l3 8h9l-7 5 3 8-8-5-8 5 3-8-7-5h9z" fill="#D8ECFF"/>'
    );
  }

  function star(color) { return stars(color); }

  function thermometer(color) {
    const c = color || '#FFD6E0';
    return svg(
      '<rect x="52" y="16" width="16" height="60" rx="8" fill="#D8ECFF"/>' +
      '<rect x="56" y="26" width="8" height="42" rx="4" fill="' + c + '"/>' +
      '<circle cx="60" cy="90" r="18" fill="' + c + '"/>' +
      '<circle cx="60" cy="90" r="8" fill="#fff"/>'
    );
  }

  function baby(color) {
    const c = color || '#FFD6E0';
    return svg(
      '<circle cx="60" cy="40" r="24" fill="' + c + '"/>' +
      '<circle cx="51" cy="38" r="3" fill="#25232E"/>' +
      '<circle cx="69" cy="38" r="3" fill="#25232E"/>' +
      '<path d="M52 50c4 5 12 5 16 0" stroke="#25232E" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="60" cy="90" rx="30" ry="22" fill="#D8ECFF"/>' +
      '<circle cx="34" cy="48" r="7" fill="' + c + '"/>' +
      '<circle cx="86" cy="48" r="7" fill="' + c + '"/>'
    );
  }

  function pill(color) {
    const c = color || '#E7DDFF';
    return svg(
      '<rect x="28" y="48" width="64" height="28" rx="14" fill="' + c + '"/>' +
      '<rect x="60" y="48" width="32" height="28" rx="14" fill="#FFD6E0"/>' +
      '<line x1="60" y1="48" x2="60" y2="76" stroke="#fff" stroke-width="2"/>'
    );
  }

  function heart(color) {
    const c = color || '#FFD6E0';
    return svg(
      '<path d="M60 98S22 72 22 48a18 18 0 0 1 36-6 18 18 0 0 1 36 6c0 24-38 50-38 50z" fill="' + c + '"/>'
    );
  }

  window.FamCare = window.FamCare || {};
  window.FamCare.illustrations = {
    cloud: cloud,
    sun: sun,
    bottle: bottle,
    moon: moon,
    stars: stars,
    star: star,
    thermometer: thermometer,
    baby: baby,
    pill: pill,
    heart: heart
  };
})();
