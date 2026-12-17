/* Mondomo — mode Salon (plateau sur la télé, chaque joueur sur son téléphone)
   Liaison par Firebase Realtime Database (formule gratuite), en REST + flux d'événements.
   Exporté : window.MondomoSalon */
(function () {
  'use strict';
  var BASE = 'https://lotolabo-6a93e-default-rtdb.europe-west1.firebasedatabase.app/mondomo_salons/';
  var LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';     // sans I ni O (confusion avec 1 et 0)
  var TV_URL = 'https://airfilmstudio-collab.github.io/mondomo/tv';
  var JOIN_URL = 'https://airfilmstudio-collab.github.io/mondomo/jeu/?salon=';

  function devId() {
    var k = 'mondomo.salon.dev', v = null;
    try { v = sessionStorage.getItem(k); } catch (e) {}
    if (!v) {
      v = Math.random().toString(36).slice(2, 10);
      try { sessionStorage.setItem(k, v); } catch (e) {}
    }
    return v;
  }
  function newCode() {
    var s = '';
    for (var i = 0; i < 4; i++) s += LETTERS.charAt(Math.floor(Math.random() * LETTERS.length));
    return s;
  }
  function validCode(c) { return /^[A-HJ-NP-Z]{4}$/.test(c || ''); }
  function url(code, path) { return BASE + code + (path ? '/' + path : '') + '.json'; }
  function req(method, code, path, body) {
    return fetch(url(code, path), { method: method, body: body === undefined ? undefined : JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error('salon ' + r.status); return r.json(); });
  }
  function get(code, path) { return req('GET', code, path); }
  function put(code, path, v) { return req('PUT', code, path, v); }
  function patch(code, path, v) { return req('PATCH', code, path, v); }
  function remove(code) { return req('DELETE', code); }

  // applique une mise à jour { path, data } du flux à la copie locale
  function apply(root, path, data, merge) {
    var parts = path.split('/').filter(Boolean);
    if (!parts.length) {
      if (!merge) return data;
      root = root && typeof root === 'object' ? root : {};
      Object.keys(data || {}).forEach(function (k) { root = apply(root, k, data[k], false); });
      return root;
    }
    root = root && typeof root === 'object' ? root : {};
    var node = root;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!node[parts[i]] || typeof node[parts[i]] !== 'object') node[parts[i]] = {};
      node = node[parts[i]];
    }
    var last = parts[parts.length - 1];
    if (merge && data && typeof data === 'object') {
      node[last] = node[last] && typeof node[last] === 'object' ? node[last] : {};
      Object.keys(data).forEach(function (k) {
        if (data[k] === null) delete node[last][k]; else node[last][k] = data[k];
      });
    } else if (data === null) delete node[last];
    else node[last] = data;
    return root;
  }
  // écoute un salon : onData(copie complète) à chaque changement
  function listen(code, onData, onError) {
    var room = null, es = null, closed = false, retry = 0;
    function open() {
      if (closed) return;
      es = new EventSource(url(code));
      es.addEventListener('put', function (e) { var m = JSON.parse(e.data); room = apply(room, m.path, m.data, false); retry = 0; onData(room); });
      es.addEventListener('patch', function (e) { var m = JSON.parse(e.data); room = apply(room, m.path, m.data, true); onData(room); });
      es.addEventListener('cancel', function () { if (onError) onError('cancel'); });
      es.addEventListener('auth_revoked', function () { es.close(); setTimeout(open, 1000); });
      es.onerror = function () {
        if (closed) return;
        if (es.readyState === 2) { retry++; setTimeout(open, Math.min(10000, 1000 * retry)); }
        if (onError) onError('net');
      };
    }
    open();
    return { close: function () { closed = true; if (es) es.close(); }, get room() { return room; } };
  }
  // crée un salon libre (pour la télé)
  function create(lang) {
    var code = newCode(), me = devId();
    return get(code).then(function (r) {
      if (r && r.t && Date.now() - r.t < 12 * 3600 * 1000) return create(lang);   // déjà pris
      return put(code, '', { t: Date.now(), status: 'lobby', host: me, lang: lang || 'fr', players: {} }).then(function () { return code; });
    });
  }
  function join(code, names) {
    var me = devId(), upd = {};
    names.forEach(function (n, i) { upd[me + '_' + i] = { name: n, dev: me, at: Date.now() + i }; });
    return get(code).then(function (r) {
      if (!r || !r.t) throw new Error('absent');
      if (r.status !== 'lobby') throw new Error('started');
      var p = patch(code, 'players', upd);
      if (!r.chief) p = p.then(function () { return put(code, 'chief', me); });
      return p.then(function () { return r; });
    });
  }
  window.MondomoSalon = { BASE: BASE, TV_URL: TV_URL, JOIN_URL: JOIN_URL, devId: devId, validCode: validCode,
    get: get, put: put, patch: patch, remove: remove, listen: listen, create: create, join: join, _apply: apply };
})();
