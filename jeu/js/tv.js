/* Mondomo — écran de télé du mode Salon : plateau géant, scores, dernier mot et sa définition.
   La télé joue aussi les coups des joueurs « ordinateur ». */
(function () {
  'use strict';
  var E = window.MondomoEngine, D = window.MondomoDefs, SA = window.MondomoSalon, I18N = window.MONDOMO_I18N;
  var ui = (navigator.language || 'fr').slice(0, 2); if (!I18N[ui]) ui = 'fr';
  var T = I18N[ui];
  var $ = function (s) { return document.querySelector(s); };
  var el = function (t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  var me = SA.devId(), code = null, room = null, g = null, gv = 0, cells = [], aiBusy = false, defKey = '', restartTimer = null;

  $('#tv-join').textContent = T.tvJoin; $('#tv-scan').textContent = T.tvScan; $('#tv-wait').textContent = T.tvWaitStart;
  $('#tv-players-h').textContent = T.tvPlayers; $('#tv-last-h').textContent = T.tvLast; $('#tv-sub').textContent = '';

  function msg(t, ms) { var m = $('#tv-msg'); m.textContent = t; m.classList.remove('hidden'); clearTimeout(msg.t); msg.t = setTimeout(function () { m.classList.add('hidden'); }, ms || 4000); }
  function buildBoard() {
    var b = $('#tv-board'); b.innerHTML = ''; cells = [];
    b.style.gridTemplateColumns = 'repeat(' + E.SIZE + ', 1fr)';
    for (var r = 0; r < E.SIZE; r++) for (var c = 0; c < E.SIZE; c++) {
      var k = E.LAYOUT[r][c], d = el('div', 'cell');
      if (k === '*') { d.classList.add('b-star'); d.textContent = '★'; }
      else if (k !== '.') { d.classList.add('b-' + k); d.textContent = T.bonusLabels[k]; }
      b.appendChild(d); cells.push(d);
    }
  }
  function loadDict(lang, cb) {
    if (window.MONDOMO_DICTS && window.MONDOMO_DICTS[lang]) return cb();
    var s = document.createElement('script'); s.src = 'dict/dict_' + lang + '.js'; s.onload = function () {
      var n = document.createElement('script'); n.src = 'dict/nodef_' + lang + '.js'; n.onload = n.onerror = cb; document.head.appendChild(n);
    }; document.head.appendChild(s);
  }
  function renderBoard(last) {
    for (var i = 0; i < cells.length; i++) {
      var old = cells[i].querySelector('.tile'); if (old) cells[i].removeChild(old);
      var b = g.board[i];
      if (b) {
        var t = el('div', 'tile' + (b.b ? ' blank' : ''));
        t.appendChild(document.createTextNode(g.dict.alphabet[b.l]));
        if (!b.b) t.appendChild(el('span', 'v', String(g.dict.values[b.l])));
        if (last.indexOf(i) >= 0) t.classList.add('last');
        cells[i].appendChild(t);
      }
    }
  }
  function renderPlayers(list, curIdx) {
    var box = $('#tv-scores'); box.innerHTML = '';
    list.forEach(function (p, i) {
      var d = el('div', 'tv-score' + (i === curIdx ? ' cur' : ''));
      d.appendChild(el('span', '', p.name)); d.appendChild(el('b', '', p.score === undefined ? '' : String(p.score)));
      box.appendChild(d);
    });
  }
  function showDef(st) {
    var h = g.history, lp = null;
    for (var i = h.length - 1; i >= 0; i--) if (h[i].type === 'play') { lp = h[i]; break; }
    var p = $('#tv-last-p');
    if (!lp) { p.classList.add('hidden'); return; }
    p.classList.remove('hidden');
    var key = gv + ':' + lp.words.join(',');
    if (key === defKey) return;
    defKey = key;
    $('#tv-word').textContent = lp.words.map(function (w) { return w.toLowerCase(); }).join(' · ') + '  +' + lp.score;
    var box = $('#tv-def'); box.textContent = '';
    D.lookup(lp.words[0], g.lang, ui).then(function (r) {
      if (defKey !== key) return;
      box.innerHTML = '';
      if (r.status !== 'ok') { box.textContent = r.status === 'nodef' ? T.defNodef : r.status === 'offline' ? T.defOffline : T.defNone; return; }
      box.appendChild(el('b', '', r.spelling + ' : '));
      box.appendChild(document.createTextNode(r.defs[0].text));
      if (r.lemmas && r.lemmas[0]) {
        box.appendChild(el('br'));
        box.appendChild(el('i', '', T.lemmaMeans + ' « ' + r.lemmas[0].word + ' » : '));
        box.appendChild(document.createTextNode(r.lemmas[0].defs[0].text));
      }
    });
  }
  function aiMove() {
    var cur = g.players[g.current];
    if (aiBusy || g.over || cur.type !== 'ai' || room.host !== me) return;
    aiBusy = true;
    var nd = (window.MONDOMO_NODEF || {})[g.lang] || [], ex = {};
    nd.forEach(function (w) { ex[w] = 1; });
    var myV = gv;
    setTimeout(function () {
      if (myV !== gv) { aiBusy = false; return; }
      var res = E.aiTurn(g, cur.level || 3, null, { exclude: ex });
      var last = res.type === 'play' ? res.move.placements.map(function (p) { return p.r * E.SIZE + p.c; }) : [];
      var hh = g.history[g.history.length - 1], txt = '';
      if (hh) txt = cur.name + (hh.type === 'play' ? ' ' + T.played + ' ' + hh.words.join(', ') + ' (+' + hh.score + ')' : ' ' + T.passed);
      SA.patch(code, '', { state: { g: g.serialize(), v: gv + 1, cells: last, last: txt }, status: g.over ? 'over' : 'play' })
        .then(function () { aiBusy = false; }, function () { aiBusy = false; msg(T.salonNet); });
    }, 1400);
  }
  function onRoom(r) {
    if (!r) return;
    room = r;
    if (r.status === 'lobby' || !r.state) {
      $('#tv-lobby').classList.remove('hidden'); $('#tv-turn-p').classList.add('hidden'); $('#tv-last-p').classList.add('hidden');
      var ps = Object.keys(r.players || {}).map(function (k) { return r.players[k]; }).sort(function (a, b) { return a.at - b.at; });
      renderPlayers(ps.map(function (p) { return { name: p.name }; }), -1);
      return;
    }
    $('#tv-lobby').classList.add('hidden');
    loadDict(r.lang || 'fr', function () {
      if (r.state.v === gv && g) return;
      gv = r.state.v;
      g = E.Game.restore(r.state.g);
      renderBoard(r.state.cells || []);
      renderPlayers(g.players, g.over ? -1 : g.current);
      var tp = $('#tv-turn-p'); tp.classList.remove('hidden');
      if (g.over) {
        var rk = g.ranking();
        $('#tv-turn').textContent = T.tvOver + ' — ' + T.winner + ' : ' + rk[0].name;
        $('#tv-bag').textContent = T.tvNew + ' : 1 min 30';
      } else {
        $('#tv-turn').textContent = T.tvTurn.replace('{n}', g.players[g.current].name);
        $('#tv-bag').textContent = T.tvBag + ' : ' + g.bag.length;
      }
      if (r.state.last) msg(r.state.last);
      showDef();
      aiMove();
      if (g.over && room.host === me && !restartTimer) {
        // fin de partie : le salon est effacé, puis un nouveau salon s'ouvre
        restartTimer = setTimeout(function () {
          SA.remove(code).then(function () { location.href = location.pathname; }, function () { location.href = location.pathname; });
        }, 90000);
      }
    });
  }
  function drawQR(text) {
    var box = $('#tv-qr'); box.innerHTML = '';
    if (!window.qrcode) { box.appendChild(el('div', 'tv-small', text)); return; }
    var q = window.qrcode(0, 'M'); q.addData(text); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }
  function start() {
    buildBoard();
    var want = /[?&]code=([A-Za-z]{4})/.exec(location.search);
    var p = want ? Promise.resolve(want[1].toUpperCase()) : SA.create('fr');
    p.then(function (c) {
      code = c;
      $('#tv-code').textContent = c;
      document.title = 'Mondomo · ' + c;
      drawQR(SA.JOIN_URL + c);
      try { history.replaceState(null, '', location.pathname + '?code=' + c); } catch (e) {}
      var netFails = 0;
      SA.listen(c, function (r) { netFails = 0; onRoom(r); }, function (e) { if (e === 'net' && ++netFails >= 3) msg(T.salonNet, 2500); });
    }, function () { msg(T.salonNet, 10000); setTimeout(start, 5000); });
  }
  start();
  window.MondomoTV = { get room() { return room; }, get code() { return code; } };
})();
