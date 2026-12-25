(function () {
  'use strict';

  let currentRoute = { path: '/today', params: {} };
  const changeFns = [];

  function parse() {
    let hash = window.location.hash || '#/today';
    if (hash.charAt(0) === '#') hash = hash.slice(1);
    if (hash.charAt(0) === '/') hash = hash.slice(1);
    const parts = hash.split('/').filter(Boolean);
    if (!parts.length) parts.push('today');
    const route = parts[0];
    const params = {};
    if (route === 'member' && parts[1]) {
      params.id = parts[1];
      if (parts[2]) params.tab = parts[2];
    }
    currentRoute = { path: '/' + route, params: params, name: route };
    return currentRoute;
  }

  function current() {
    return currentRoute;
  }

  function go(path) {
    if (path.charAt(0) !== '#') path = '#/' + path.replace(/^\//, '');
    window.location.hash = path;
  }

  function onChange(fn) {
    if (typeof fn === 'function') changeFns.push(fn);
  }

  function emit() {
    parse();
    changeFns.forEach(function (fn) {
      try { fn(currentRoute); } catch (e) { console.error(e); }
    });
  }

  window.addEventListener('hashchange', emit);

  window.FamCare = window.FamCare || {};
  window.FamCare.router = {
    current: current,
    go: go,
    onChange: onChange,
    parse: parse
  };
})();
