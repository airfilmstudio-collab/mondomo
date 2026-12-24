/* Mondomo — interface */
(function () {
  'use strict';
  var E = window.MondomoEngine, I18N = window.MONDOMO_I18N;
  var VERSION = '1.4.2';
  var D = window.MondomoDefs;
  function hasPremium() { return !!(window.MondomoPremium && window.MondomoPremium.has()); }
  function lockedLevel(i) { return !hasPremium() && +i > 3; }
  var SAVE_KEY = 'mondomo.save', SET_KEY = 'mondomo.settings', DAILY_KEY = 'mondomo.daily.';
  var DAILY_TURNS = 10;
  var $ = function (s) { return document.querySelector(s); };
  var el = function (tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };

  /* ---------- Réglages ---------- */
  var settings = { ui: null, big: false, aiDefs: true, rare: 'accept', dictLang: 'fr', coach: true };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); } catch (e) {}
  if (!settings.ui) {
    var nav = (navigator.language || 'fr').slice(0, 2);
    settings.ui = I18N[nav] ? nav : 'en';
  }
  var T = I18N[settings.ui];
  function saveSettings() { try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch (e) {} }
  function applyTexts() {
    T = I18N[settings.ui];
    document.documentElement.lang = settings.ui;
    document.body.classList.toggle('big-text', !!settings.big);
    document.querySelectorAll('[data-t]').forEach(function (n) { var v = T[n.getAttribute('data-t')]; if (typeof v === 'string') n.textContent = v; });
    $('#build-tag').textContent = 'Mondomo ' + VERSION;
    refreshResume();
  }

  /* ---------- Chargement des dictionnaires à la demande ---------- */
  function loadScript(src, ok, ko) {
    var s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = ko || ok;
    document.head.appendChild(s);
  }
  function ensureDict(lang, cb) {
    var haveDict = window.MONDOMO_DICTS && window.MONDOMO_DICTS[lang];
    var needNodef = D && D.offlineLangs && D.offlineLangs[lang] && !(window.MONDOMO_NODEF && window.MONDOMO_NODEF[lang]);
    function step2() { if (needNodef) loadScript('dict/nodef_' + lang + '.js', cb); else cb(); }
    if (haveDict) return step2();
    loadScript('dict/dict_' + lang + '.js', step2, function () { toast('Dictionnaire introuvable : ' + lang); });
  }
  // mots reconnus par le dictionnaire mais sans définition (l'ordinateur ne les joue pas)
  function nodefMap(lang) {
    var n = (window.MONDOMO_NODEF || {})[lang] || [];
    if (!n._map) { n._map = {}; n.forEach(function (w) { n._map[w] = 1; }); }
    return n._map;
  }

  /* ---------- Écrans ---------- */
  function show(id) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.toggle('active', s.id === id); });
    document.documentElement.classList.toggle('in-game', id === 'game');
    window.scrollTo(0, 0);
  }
  var toastTimer;
  function toast(msg, ms) {
    var t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 2600);
  }
  function sheet(build) {
    var o = $('#overlay'), s = $('#sheet');
    s.innerHTML = '';
    build(s);
    o.classList.remove('hidden');
  }
  function closeSheet() { $('#overlay').classList.add('hidden'); }

  /* ---------- Préparation ---------- */
  var setup = { mode: 'solo', players: [] };
  function levelOptions(sel) {
    var html = '<option value="human">' + T.human + '</option>';
    for (var i = 1; i <= 8; i++) {
      var locked = lockedLevel(i);
      html += '<option value="' + i + '"' + (String(sel) === String(i) ? ' selected' : '') + '>' +
        (locked ? '🔒 ' : '') + T.lvShort + ' ' + i + ' — ' + T.levels[i - 1] + '</option>';
    }
    return html;
  }
  function openSetup(mode) {
    setup.mode = mode;
    $('#setup-title').textContent = T.setupTitle[mode];
    $('#dict-lang').value = setup.dict || settings.ui;
    if (mode === 'solo' || mode === 'blitz') setup.players = [{ name: T.you, type: 'human' }, { name: T.computer, type: 'ai', level: mode === 'blitz' && hasPremium() ? 4 : 3 }];
    else if (mode === 'family') setup.players = [{ name: T.player + ' 1', type: 'human' }, { name: T.player + ' 2', type: 'human' }];
    else setup.players = [{ name: T.you, type: 'human' }];
    $('#players-block').classList.toggle('hidden', mode === 'daily');
    $('#time-field').classList.toggle('hidden', mode !== 'blitz');
    renderPlayers();
    show('setup');
  }
  function renderPlayers() {
    var box = $('#players');
    box.innerHTML = '';
    var hint = $('#premium-hint');
    if (hint) {
      var showH = window.MondomoPremium && !hasPremium() && setup.mode !== 'daily';
      hint.classList.toggle('hidden', !showH); hint.textContent = T.premiumHint;
      hint.onclick = function () { MondomoPremium.open(function () { renderPlayers(); }); };
    }
    setup.players.forEach(function (p, i) {
      var row = el('div', 'player-row');
      var inp = el('input'); inp.type = 'text'; inp.value = p.name; inp.maxLength = 14;
      inp.oninput = function () { p.name = inp.value; };
      var sel = el('select'); sel.innerHTML = levelOptions(p.type === 'human' ? 'human' : p.level);
      if (p.type === 'human') sel.value = 'human';
      var fixedHuman = (setup.mode !== 'family' && i === 0);
      if (fixedHuman) sel.disabled = true;
      sel.onchange = function () {
        if (sel.value === 'human') { p.type = 'human'; }
        else {
          if (lockedLevel(sel.value)) { var want = +sel.value; sel.value = p.type === 'human' ? 'human' : String(Math.min(p.level || 3, 3));
            if (window.MondomoPremium) MondomoPremium.open(function (ok) { if (ok) { p.type = 'ai'; p.level = want; } renderPlayers(); });
            return; }
          p.type = 'ai'; p.level = +sel.value; if (/^(Joueur|Player|Jugador)/.test(p.name)) p.name = T.computer + ' ' + (i + 1);
        }
        renderPlayers();
      };
      row.appendChild(inp); row.appendChild(sel);
      if (setup.players.length > (setup.mode === 'family' ? 2 : 2) && !fixedHuman) {
        var rm = el('button', 'rm', '×');
        rm.onclick = function () { setup.players.splice(i, 1); renderPlayers(); };
        row.appendChild(rm);
      }
      box.appendChild(row);
    });
    $('#add-player').classList.toggle('hidden', setup.players.length >= 6);
  }
  $('#add-player').onclick = function () {
    var n = setup.players.length + 1;
    if (setup.mode === 'family') setup.players.push({ name: T.player + ' ' + n, type: 'human' });
    else setup.players.push({ name: T.computer + ' ' + n, type: 'ai', level: 3 });
    renderPlayers();
  };
  $('#setup-back').onclick = function () { show('home'); };
  $('#start-game').onclick = function () {
    var lang = $('#dict-lang').value;
    setup.dict = lang;
    settings.dictLang = lang; saveSettings();
    ensureDict(lang, function () { newGame(lang); });
  };

  /* ---------- Partie ---------- */
  var S = null; // état d'interface de la partie en cours
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function newGame(lang) {
    var mode = setup.mode, opts = { lang: lang, mode: mode === 'family' || mode === 'solo' ? 'classic' : mode };
    var players = setup.players.map(function (p, i) {
      var name = (p.name || '').trim() || (p.type === 'human' ? T.player + ' ' + (i + 1) : T.computer + ' ' + (i + 1));
      return { name: name, type: p.type, level: p.level || 3 };
    });
    if (mode === 'daily') {
      opts.seed = E.dailySeed(todayStr(), lang);
      opts.maxTurns = DAILY_TURNS;
      players = [{ name: T.you, type: 'human' }];
    }
    if (mode === 'blitz') {
      var ms = (+$('#blitz-time').value) * 60000;
      players.forEach(function (p) { p.timeLeft = ms; });
    }
    opts.players = players;
    var g = new E.Game(opts);
    if (mode === 'blitz') g.players.forEach(function (p) { p.timeLeft = (+$('#blitz-time').value) * 60000; });
    startGame(g, { mode: mode, date: mode === 'daily' ? todayStr() : null });
  }
  function startGame(g, meta) {
    S = { g: g, meta: meta, hand: [], order: [], pending: [], selected: null, revealed: false, aiTimer: null, clock: null, handTurn: -1 };
    buildBoard();
    show('game');
    save();
    startTurn();
  }
  function humans() {
    if (S.salon) return Object.keys(S.salon.mine).length;
    return S.g.players.filter(function (p) { return p.type === 'human'; }).length;
  }
  function mineNow() { return !S.salon || !!S.salon.mine[S.g.current]; }
  function viewer() {
    // joueur dont on montre le chevalet
    var g = S.g;
    if (S.salon) {
      var mine = Object.keys(S.salon.mine).map(Number);
      if (mineNow() && (mine.length === 1 || S.revealed)) return g.current;
      return mine.length === 1 ? mine[0] : -1;
    }
    if (humans() === 1) { for (var i = 0; i < g.players.length; i++) if (g.players[i].type === 'human') return i; }
    return (g.players[g.current].type === 'human' && S.revealed) ? g.current : -1;
  }
  function myTurn() { var g = S.g; return !g.over && g.players[g.current].type === 'human' && mineNow() && (humans() === 1 || S.revealed); }
  function resetHand() {
    var v = viewer();
    S.pending = []; S.selected = null;
    if (v < 0) { S.hand = []; S.order = []; S.handOwner = -1; return; }
    var rack = S.g.players[v].rack;
    S.hand = rack.map(function (l, i) { return { id: i, l: l }; });
    S.order = S.hand.map(function (h) { return h.id; });
    S.handOwner = v;
    S.handTurn = S.g.turn;
  }
  function startTurn() {
    var g = S.g;
    clearTimeout(S.aiTimer);
    if (g.over) { stopClock(); render(); save(); return showEnd(); }
    var cur = g.players[g.current];
    if (S.salon && !mineNow()) {
      if (S.handTurn !== g.turn || S.handOwner !== viewer()) resetHand();
      render();
      // sans télé, c'est le téléphone qui a créé le salon qui joue pour l'ordinateur
      if (cur.type === 'ai' && S.salon.host) S.aiTimer = setTimeout(function () { aiPlay(g, cur); }, 900);
      return;
    }
    if (cur.type === 'human' && humans() > 1 && !S.revealed) {
      resetHand(); render(); stopClock();
      return sheet(function (s) {
        s.appendChild(el('h3', '', T.handHidden + ' ' + cur.name));
        var row = el('div', 'row'), b = el('button', 'primary', T.showRack);
        b.onclick = function () { S.revealed = true; closeSheet(); resetHand(); render(); startClock(); };
        row.appendChild(b); s.appendChild(row);
      });
    }
    if (S.handTurn !== g.turn || S.handOwner !== viewer()) resetHand();
    render();
    startClock();
    if (cur.type === 'ai' && !S.salon) {
      S.aiTimer = setTimeout(function () { aiPlay(g, cur); }, Math.max(650, (S.coachUntil || 0) - Date.now()));
    }
  }
  // l'ordinateur vérifie, si Internet est là, que ses mots ont une définition
  function aiPlay(g, cur) {
    var tries = 0;
    S.badWords = S.badWords || Object.create(nodefMap(S.g.lang));
    function finish(mv) {
      if (S.g !== g || g.over) return;
      var res = E.aiTurn(g, cur.level, null, { move: mv });
      S.lastAction = describe(g.history[g.history.length - 1]);
      if (res.type === 'play') S.lastCells = res.move.placements.map(function (p) { return p.r * E.SIZE + p.c; });
      else S.lastCells = [];
      afterAction();
    }
    (function attempt() {
      var mv = E.chooseMove(g, cur.level, null, S.badWords);
      var offlineDefs = D && D.offlineLangs && D.offlineLangs[S.g.lang];
      if (!mv || !settings.aiDefs || !D || (!offlineDefs && navigator.onLine === false) || tries >= 8) return finish(mv);
      tries++;
      Promise.all(mv.words.map(function (w) { return D.lookup(w.word, S.g.lang, settings.ui, { timeout: 3000 }); })).then(function (rs) {
        if (S.g !== g) return;
        var bad = rs.filter(function (r) { return r.status === 'none' || r.status === 'nodef'; });
        if (!bad.length) return finish(mv);
        bad.forEach(function (r) { S.badWords[r.word] = 1; });
        attempt();
      }, function () { finish(mv); });
    })();
  }
  function afterAction() {
    S.revealed = false;
    S.handTurn = -1;
    if (S.salon) salonPush();
    save();
    startTurn();
  }
  function describe(h) {
    if (!h) return '';
    var name = S.g.players[h.player].name;
    if (h.type === 'play') return name + ' ' + T.played + ' ' + h.words.join(', ') + ' (+' + h.score + ')';
    if (h.type === 'exchange') return name + ' ' + T.exchanged + ' ' + h.count + ' ' + (h.count > 1 ? T.letters : T.letter);
    if (h.type === 'pass') return name + ' ' + T.passed;
    if (h.type === 'timeout') return name + ' — ' + T.timeUp;
    return '';
  }

  /* ---------- Définitions des mots joués ---------- */
  function lastPlay() {
    var h = S.g.history;
    for (var i = h.length - 1; i >= 0; i--) if (h[i].type === 'play') return { h: h[i], i: i };
    return null;
  }
  function defLine(box, r) {
    box.innerHTML = '';
    var w = el('b', '', (r.spelling || r.word.toLowerCase()));
    box.appendChild(w);
    var t;
    if (r.status !== 'ok') t = r.status === 'offline' ? T.defOffline : r.status === 'nodef' ? T.defNodef : T.defNone;
    else if (r.lemmas && r.lemmas.length) { box.appendChild(document.createTextNode(' (' + r.lemmas[0].word + ')')); t = r.lemmas[0].defs[0].text; }
    else t = r.defs[0].text;
    box.appendChild(document.createTextNode(' : ' + t));
  }
  function updateDefs() {
    var box = $('#last-def'); if (!box || !D) return;
    var lp = lastPlay();
    if (!lp) { S.defsKey = null; box.textContent = ''; return; }
    var key = S.g.lang + ':' + lp.i + ':' + lp.h.words.join(',');
    if (S.defsKey === key) return;
    S.defsKey = key;
    var first = lp.h.words[0];
    box.textContent = T.defLoading;
    D.lookup(first, S.g.lang, settings.ui).then(function (r) {
      if (S.defsKey !== key) return;
      defLine(box, r);
      if (lp.h.words.length > 1) box.appendChild(document.createTextNode('  ·  +' + (lp.h.words.length - 1)));
    }, function () { if (S.defsKey === key) box.textContent = T.defOffline; });
  }
  function openDefs() {
    var lp = lastPlay(); if (!lp || !D) return;
    sheet(function (s) {
      s.appendChild(el('h3', '', T.defsTitle));
      var list = el('div', 'defs-list'); s.appendChild(list);
      lp.h.words.forEach(function (W) {
        var it = el('div', 'def-item'); it.appendChild(el('h4', '', W)); it.appendChild(el('p', '', T.defLoading)); list.appendChild(it);
        D.lookup(W, S.g.lang, settings.ui).then(function (r) {
          it.innerHTML = '';
          it.appendChild(el('h4', '', r.spelling || W.toLowerCase()));
          if (r.status !== 'ok') { it.appendChild(el('p', '', r.status === 'offline' ? T.defOffline : r.status === 'nodef' ? T.defNodef : T.defNone)); it.appendChild(refRow(r.spelling || W.toLowerCase())); return; }
          r.defs.forEach(function (d, k) {
            var p = el('p'); if (d.pos) p.appendChild(el('span', 'pos', d.pos)); p.appendChild(document.createTextNode((r.defs.length > 1 ? (k + 1) + '. ' : '') + d.text)); it.appendChild(p);
            if (d.example) it.appendChild(el('p', 'ex', '« ' + d.example + ' »'));
          });
          (r.lemmas || []).forEach(function (lm) {
            var b = el('div', 'lemma'); b.appendChild(el('h5', '', T.lemmaMeans + ' « ' + lm.word + ' »'));
            lm.defs.forEach(function (d, k) {
              var p = el('p'); if (d.pos) p.appendChild(el('span', 'pos', d.pos)); p.appendChild(document.createTextNode((lm.defs.length > 1 ? (k + 1) + '. ' : '') + d.text)); b.appendChild(p);
              if (d.example) b.appendChild(el('p', 'ex', '« ' + d.example + ' »'));
            });
            it.appendChild(b);
          });
          var src = el('p', 'src'); src.appendChild(document.createTextNode(T.defSource + ' : ' + r.source + ' (CC BY-SA 4.0) · '));
          var a = el('a', '', T.defOpen); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; src.appendChild(a); it.appendChild(src);
          it.appendChild(refRow(r.spelling || W.toLowerCase()));
        });
      });
      var row = el('div', 'row'), c = el('button', 'primary', T.close);
      c.onclick = closeSheet; row.appendChild(c); s.appendChild(row);
    });
  }
  $('#last-move').onclick = openDefs;
  // liens « Voir dans un dictionnaire »
  function refRow(spelling, lang) {
    var p = el('p', 'refs'); p.appendChild(document.createTextNode(T.refSee + ' : '));
    if (!D || !D.refLinks) return p;
    D.refLinks(lang || S.g.lang, spelling, settings.ui).forEach(function (l, i) {
      if (i) p.appendChild(document.createTextNode(' · '));
      var a = el('a', '', l.name); a.href = l.url; a.target = '_blank'; a.rel = 'noopener'; p.appendChild(a);
    });
    return p;
  }
  var REPORT_TO = 'airfilmstudio@gmail.com';
  function reportMissing(words) {
    var lang = S.g.lang, sub = T.reportSubject + ' (' + lang + ') : ' + words.join(', ');
    var body = T.reportBody.replace('{w}', words.join(', ')).replace('{l}', lang) + '\n\nMondomo ' + VERSION;
    window.location.href = 'mailto:' + REPORT_TO + '?subject=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(body);
  }
  // mot refusé : explication, liens, signalement
  function unknownWords(msg, words) {
    sheet(function (s) {
      s.appendChild(el('h3', '', T.unknownTitle));
      s.appendChild(el('p', '', msg));
      words.forEach(function (w) { var it = el('div', 'def-item'); it.appendChild(el('h4', '', w.toLowerCase())); it.appendChild(refRow(w.toLowerCase())); s.appendChild(it); });
      s.appendChild(el('p', 'src', T.unknownHelp));
      var row = el('div', 'row'), rp = el('button', '', T.reportMissing), c = el('button', 'primary', T.close);
      rp.onclick = function () { reportMissing(words); };
      c.onclick = closeSheet; row.appendChild(rp); row.appendChild(c); s.appendChild(row);
    });
  }
  // mot sans définition, partie à plusieurs joueurs : vote des autres
  function voteRare(words, yes, no) {
    sheet(function (s) {
      s.appendChild(el('h3', '', T.voteTitle));
      s.appendChild(el('p', '', T.voteText.replace('{w}', words.map(function (w) { return w.toLowerCase(); }).join(', '))));
      words.forEach(function (w) { s.appendChild(refRow(w.toLowerCase())); });
      var row = el('div', 'row'), n = el('button', '', T.voteNo), y = el('button', 'primary', T.voteYes);
      n.onclick = function () { closeSheet(); no(); };
      y.onclick = function () { closeSheet(); yes(); };
      row.appendChild(n); row.appendChild(y); s.appendChild(row);
    });
  }

  /* ---------- Chronomètre (Blitz) ---------- */
  function startClock() {
    stopClock();
    if (!S || S.meta.mode !== 'blitz' || S.g.over) return;
    var last = Date.now();
    S.clock = setInterval(function () {
      var g = S.g, now = Date.now(), dt = now - last; last = now;
      if (g.over) return stopClock();
      var cur = g.players[g.current];
      if (cur.type === 'human' && humans() > 1 && !S.revealed) return;
      cur.timeLeft = Math.max(0, (cur.timeLeft || 0) - dt);
      renderScores();
      if (cur.timeLeft <= 0) {
        stopClock(); clearTimeout(S.aiTimer);
        g.timeOut(g.current);
        toast(cur.name + ' — ' + T.timeUp);
        afterAction();
      }
    }, 250);
  }
  function stopClock() { if (S && S.clock) { clearInterval(S.clock); S.clock = null; } }
  function fmtTime(ms) { var s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

  /* ---------- Plateau ---------- */
  var cells = [];
  function buildBoard() {
    var b = $('#board');
    b.innerHTML = ''; cells = [];
    for (var r = 0; r < E.SIZE; r++) for (var c = 0; c < E.SIZE; c++) {
      var k = E.LAYOUT[r][c], d = el('div', 'cell');
      d.dataset.r = r; d.dataset.c = c;
      if (k === '*') { d.classList.add('b-star'); d.textContent = '★'; }
      else if (k !== '.') { d.classList.add('b-' + k); d.textContent = T.bonusLabels[k]; }
      b.appendChild(d); cells.push(d);
    }
  }
  function letterOf(l) { return S.g.dict.alphabet[l]; }
  function valueOf(l) { return S.g.dict.values[l]; }
  function tileEl(cls, letter, value, blank) {
    var t = el('div', cls + (blank ? ' blank' : ''));
    t.appendChild(document.createTextNode(letter));
    if (!blank && value !== undefined) t.appendChild(el('span', 'v', String(value)));
    return t;
  }
  function render() {
    var g = S.g;
    // plateau
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i], old = cell.querySelector('.tile');
      if (old) cell.removeChild(old);
      var b = g.board[i];
      if (b) {
        var t = tileEl('tile', letterOf(b.l), valueOf(b.l), b.b);
        if (S.lastCells && S.lastCells.indexOf(i) >= 0) t.classList.add('last');
        cell.appendChild(t);
      }
    }
    S.pending.forEach(function (p) {
      var h = S.hand[p.id];
      var t = tileEl('tile pending', p.l >= 0 ? letterOf(p.l) : '?', h.l >= 0 ? valueOf(p.l) : undefined, h.l < 0);
      t.dataset.id = p.id;
      cells[p.r * E.SIZE + p.c].appendChild(t);
    });
    // chevalet
    var rack = $('#rack');
    rack.innerHTML = '';
    var inPending = {};
    S.pending.forEach(function (p) { inPending[p.id] = 1; });
    var shown = S.order.filter(function (id) { return !inPending[id]; });
    for (var k = 0; k < E.RACK; k++) {
      var slot = el('div', 'rslot');
      slot.dataset.slot = k;
      var id = shown[k];
      if (id !== undefined) {
        var h = S.hand[id];
        var rt = tileEl('rtile', h.l >= 0 ? letterOf(h.l) : '?', h.l >= 0 ? valueOf(h.l) : undefined, h.l < 0);
        rt.dataset.id = id;
        if (S.selected === id) rt.classList.add('sel');
        slot.appendChild(rt);
      }
      rack.appendChild(slot);
    }
    rack.classList.toggle('rack-hidden', viewer() < 0);
    renderScores();
    // statut
    var st = $('#status'), cur = g.players[g.current];
    st.classList.toggle('mine', myTurn());
    if (g.over) st.textContent = T.over;
    else if (cur.type === 'ai') st.textContent = T.thinking;
    else if (S.meta.mode === 'daily') st.textContent = T.yourTurn + ' · ' + (DAILY_TURNS - g.turn) + ' ' + T.dailyLeft;
    else if (S.salon && !mineNow()) st.textContent = T.turnOf + ' ' + cur.name;
    else st.textContent = humans() > 1 ? T.turnOf + ' ' + cur.name : T.yourTurn;
    $('#bag-count').textContent = g.bag.length;
    $('.bag').classList.toggle('low', g.bag.length <= 7);
    $('#last-text').textContent = S.lastAction || '';
    updateDefs();
    // boutons
    var mine = myTurn();
    $('#act-recall').disabled = !mine || !S.pending.length;
    $('#act-shuffle').disabled = !mine;
    $('#act-exchange').disabled = !mine || g.bag.length < E.EXCHANGE_MIN;
    $('#act-pass').disabled = !mine;
    var pb = $('#act-play');
    pb.disabled = !mine || !S.pending.length;
    var ev = S.pending.length && S.pending.every(function (p) { return p.l >= 0; }) ? g.evaluate(placements()) : null;
    pb.textContent = T.play + (ev && ev.ok ? ' · ' + ev.score + ' ' + T.points : '');
  }
  function renderScores() {
    var g = S.g, box = $('#scores');
    box.innerHTML = '';
    g.players.forEach(function (p, i) {
      var d = el('div', 'sc' + (i === g.current && !g.over ? ' cur' : ''));
      d.appendChild(el('div', 'n', p.name));
      if (p.type === 'ai') d.appendChild(el('div', 'lv', T.lvShort + ' ' + (p.level || 3) + ' · ' + T.levels[(p.level || 3) - 1]));
      d.appendChild(el('div', 's', String(p.score)));
      if (S.meta.mode === 'blitz') d.appendChild(el('div', 'clk', fmtTime(p.timeLeft || 0)));
      box.appendChild(d);
    });
  }
  function placements() {
    return S.pending.map(function (p) { return { r: p.r, c: p.c, l: p.l, b: S.hand[p.id].l < 0 }; });
  }

  /* ---------- Poser les lettres ---------- */
  function cellFree(r, c) {
    if (S.g.at(r, c)) return false;
    return !S.pending.some(function (p) { return p.r === r && p.c === c; });
  }
  function placeTile(id, r, c) {
    if (!myTurn() || !cellFree(r, c)) return;
    var h = S.hand[id];
    var existing = S.pending.filter(function (p) { return p.id === id; })[0];
    if (existing) { existing.r = r; existing.c = c; S.selected = null; render(); return; }
    var p = { id: id, r: r, c: c, l: h.l };
    S.pending.push(p);
    S.selected = null;
    render();
    if (h.l < 0) askJoker(p);
  }
  function askJoker(p) {
    sheet(function (s) {
      s.appendChild(el('h3', '', T.jokerTitle));
      var grid = el('div', 'letters');
      S.g.dict.alphabet.forEach(function (ch, l) {
        var b = el('button', '', ch);
        b.onclick = function () { p.l = l; closeSheet(); render(); };
        grid.appendChild(b);
      });
      s.appendChild(grid);
      var row = el('div', 'row'), c = el('button', '', T.cancel);
      c.onclick = function () { unplace(p.id); closeSheet(); };
      row.appendChild(c); s.appendChild(row);
    });
  }
  function unplace(id) {
    S.pending = S.pending.filter(function (p) { return p.id !== id; });
    render();
  }
  function moveInRack(id, slot) {
    var inPending = {};
    S.pending.forEach(function (p) { inPending[p.id] = 1; });
    var shown = S.order.filter(function (x) { return !inPending[x] && x !== id; });
    slot = Math.max(0, Math.min(slot, shown.length));
    shown.splice(slot, 0, id);
    var rest = S.order.filter(function (x) { return inPending[x] && x !== id; });
    S.order = shown.concat(rest);
  }

  /* glisser-déposer : souris, doigt et stylet */
  var drag = null;
  function startDrag(ev) {
    var t = ev.target.closest('.rtile, .tile.pending');
    if (!t || !myTurn()) return;
    ev.preventDefault();
    drag = { id: +t.dataset.id, from: t.classList.contains('rtile') ? 'rack' : 'board', x: ev.clientX, y: ev.clientY, moved: false, src: t, ghost: null, pid: ev.pointerId };
    try { t.setPointerCapture(ev.pointerId); } catch (e) {}
  }
  function targetAt(x, y) {
    var n = document.elementFromPoint(x, y);
    if (!n) return null;
    var cell = n.closest('.cell');
    if (cell) return { type: 'cell', r: +cell.dataset.r, c: +cell.dataset.c, node: cell };
    var slot = n.closest('.rslot');
    if (slot) return { type: 'slot', slot: +slot.dataset.slot, node: slot };
    if (n.closest('#rack')) return { type: 'slot', slot: 99 };
    return null;
  }
  var lastDrop = null;
  function moveDrag(ev) {
    if (!drag || ev.pointerId !== drag.pid) return;
    var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && dx * dx + dy * dy < 49) return;
    if (!drag.moved) {
      drag.moved = true;
      var h = S.hand[drag.id];
      var pend = S.pending.filter(function (p) { return p.id === drag.id; })[0];
      var letter = h.l >= 0 ? letterOf(h.l) : (pend && pend.l >= 0 ? letterOf(pend.l) : '?');
      drag.ghost = el('div', 'drag-ghost', letter);
      document.body.appendChild(drag.ghost);
      drag.src.style.opacity = '0.25';
    }
    drag.ghost.style.left = ev.clientX + 'px';
    drag.ghost.style.top = ev.clientY + 'px';
    var tg = targetAt(ev.clientX, ev.clientY);
    if (lastDrop) lastDrop.classList.remove('drop');
    lastDrop = null;
    if (tg && tg.type === 'cell' && cellFree(tg.r, tg.c)) { tg.node.classList.add('drop'); lastDrop = tg.node; }
  }
  function endDrag(ev) {
    if (!drag || ev.pointerId !== drag.pid) return;
    var d = drag; drag = null;
    try { if (d.src.hasPointerCapture && d.src.hasPointerCapture(ev.pointerId)) d.src.releasePointerCapture(ev.pointerId); } catch (e) {}
    if (lastDrop) { lastDrop.classList.remove('drop'); lastDrop = null; }
    if (d.ghost) d.ghost.remove();
    d.src.style.opacity = '';
    if (!d.moved) {
      // simple appui
      if (d.from === 'rack') { S.selected = (S.selected === d.id) ? null : d.id; render(); }
      else unplace(d.id);
      return;
    }
    var tg = targetAt(ev.clientX, ev.clientY);
    if (tg && tg.type === 'cell') { placeTile(d.id, tg.r, tg.c); return; }
    if (tg && tg.type === 'slot') {
      if (d.from === 'board') S.pending = S.pending.filter(function (p) { return p.id !== d.id; });
      moveInRack(d.id, tg.slot);
      render();
      return;
    }
    render();
  }
  document.addEventListener('pointerdown', function (ev) {
    if (ev.target.closest('#rack, #board')) startDrag(ev);
  });
  document.addEventListener('pointermove', moveDrag);
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', function (ev) { if (drag) { endDrag(ev); } });
  $('#board').addEventListener('click', function (ev) {
    var cell = ev.target.closest('.cell');
    if (!cell || S.selected === null || S.selected === undefined) return;
    if (ev.target.closest('.tile')) return;
    placeTile(S.selected, +cell.dataset.r, +cell.dataset.c);
  });

  /* ---------- Actions ---------- */
  $('#act-recall').onclick = function () { S.pending = []; S.selected = null; render(); };
  $('#act-shuffle').onclick = function () {
    for (var i = S.order.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = S.order[i]; S.order[i] = S.order[j]; S.order[j] = t; }
    render();
  };
  $('#act-pass').onclick = function () {
    if (!myTurn()) return;
    S.pending = [];
    var best = coachBest();
    S.g.pass();
    S.lastAction = describe(S.g.history[S.g.history.length - 1]); S.lastCells = [];
    afterAction();
    showCoach(best, 0);
  };
  $('#act-exchange').onclick = function () {
    if (!myTurn()) return;
    S.pending = [];
    render();
    var picked = {};
    sheet(function (s) {
      s.appendChild(el('h3', '', T.exchangeTitle));
      var grid = el('div', 'ex-rack');
      S.order.forEach(function (id) {
        var h = S.hand[id], b = el('button', '', h.l >= 0 ? letterOf(h.l) : '?');
        b.onclick = function () { picked[id] = !picked[id]; b.classList.toggle('on', !!picked[id]); };
        grid.appendChild(b);
      });
      s.appendChild(grid);
      var row = el('div', 'row'), c = el('button', '', T.cancel), ok = el('button', 'primary', T.confirm);
      c.onclick = closeSheet;
      ok.onclick = function () {
        var ids = Object.keys(picked).filter(function (k) { return picked[k]; }).map(Number);
        if (!ids.length) return;
        var res = S.g.exchange(ids);
        closeSheet();
        if (!res.ok) return toast(T.errors[res.error] || res.error);
        S.lastAction = describe(S.g.history[S.g.history.length - 1]); S.lastCells = [];
        afterAction();
      };
      row.appendChild(c); row.appendChild(ok); s.appendChild(row);
    });
  };
  /* ---------- Lettres restantes (sac + chevalets des adversaires) ---------- */
  function openRemaining() {
    if (!S || !S.g) return;
    var g = S.g, v = viewer(), cnt = {}, total = 0;
    function add(l) { var k = l < 0 ? '?' : letterOf(l); cnt[k] = (cnt[k] || 0) + 1; total++; }
    g.bag.forEach(function (x) { add(typeof x === 'object' ? x.l : x); });
    g.players.forEach(function (p, i) { if (i !== v) p.rack.forEach(add); });
    sheet(function (s) {
      s.appendChild(el('h3', '', T.remTitle));
      s.appendChild(el('p', '', T.remText.replace('{b}', g.bag.length).replace('{t}', total)));
      var grid = el('div', 'rem-grid');
      Object.keys(cnt).sort(function (a, b) { return a === '?' ? 1 : b === '?' ? -1 : a.localeCompare(b); }).forEach(function (k) {
        var c = el('div', 'rem'); c.appendChild(el('b', '', k === '?' ? '★' : k)); c.appendChild(el('span', '', '×' + cnt[k]));
        grid.appendChild(c);
      });
      s.appendChild(grid);
      var row = el('div', 'row'), c = el('button', 'primary', T.close); c.onclick = closeSheet; row.appendChild(c); s.appendChild(row);
    });
  }
  $('.bag').onclick = openRemaining;

  /* ---------- Conseil : le meilleur coup qu'on aurait pu jouer ---------- */
  function coachBest() {
    // seulement quand un seul joueur regarde l'écran (solo, défi, ou son propre téléphone au salon)
    if (!settings.coach || humans() !== 1) return null;
    var g = S.g, nd = nodefMap(g.lang);
    var ms = E.genMoves(g, g.players[g.current].rack).filter(function (m) {
      return !m.words.some(function (w) { return nd[w.word]; });
    });
    if (!ms.length) return null;
    ms.sort(function (a, b) { return b.score - a.score; });
    return ms[0];
  }
  var coachTimer = null;
  function clearCoach() {
    clearTimeout(coachTimer);
    document.querySelectorAll('.coach-ghost').forEach(function (n) { n.parentNode.removeChild(n); });
    var c = $('#coach'); if (c) c.classList.add('hidden');
  }
  function showCoach(best, got) {
    if (!best || best.score < got + 3) return;
    clearCoach();
    best.placements.forEach(function (p) {
      var gtile = el('div', 'coach-ghost', letterOf(p.l));
      if (p.b) gtile.classList.add('blank');
      cells[p.r * E.SIZE + p.c].appendChild(gtile);
    });
    var c = $('#coach');
    if (!c) { c = el('div', 'coach hidden'); c.id = 'coach'; document.body.appendChild(c); }
    var w = best.words.map(function (x) { return x.word.toLowerCase(); }).join(', ');
    c.textContent = (got > 0 ? T.coachText : T.coachPass).replace('{w}', w).replace('{s}', best.score).replace('{p}', got);
    c.classList.remove('hidden');
    S.coachUntil = Date.now() + 5000;
    coachTimer = setTimeout(clearCoach, 5000);
  }

  $('#act-play').onclick = function () {
    if (!myTurn() || !S.pending.length) return;
    if (S.pending.some(function (p) { return p.l < 0; })) return;
    var pl = placements();
    var ev = S.g.evaluate(pl);
    if (ev && ev.ok && settings.rare === 'vote' && humans() > 1) {
      var nd = nodefMap(S.g.lang), rare = ev.words.map(function (w) { return w.word; }).filter(function (w) { return nd[w]; });
      if (rare.length) return voteRare(rare, function () { doPlay(pl); }, function () { toast(T.voteRefused, 3200); });
    }
    doPlay(pl);
  };
  function doPlay(pl) {
    var best = coachBest();
    var res = S.g.play(pl);
    if (!res.ok) {
      var msg = T.errors[res.error] || res.error;
      if (res.error === 'word') { msg += res.invalid.join(', '); return unknownWords(msg, res.invalid); }
      return toast(msg, 3200);
    }
    S.lastCells = pl.map(function (p) { return p.r * E.SIZE + p.c; });
    S.lastAction = describe(S.g.history[S.g.history.length - 1]);
    if (res.bonus) toast('Mondomo ! +' + res.bonus);
    S.pending = [];
    afterAction();
    showCoach(best, res.score);
  }

  /* ---------- Fin de partie ---------- */
  function showEnd() {
    var g = S.g;
    clearSave();
    if (S.meta.mode === 'daily') {
      var key = DAILY_KEY + g.lang + '.' + S.meta.date, score = g.players[0].score;
      var first = null;
      try { first = localStorage.getItem(key); if (first === null) localStorage.setItem(key, String(score)); } catch (e) {}
    }
    sheet(function (s) {
      s.appendChild(el('h3', '', T.over));
      if (S.meta.mode === 'daily') {
        var sc = g.players[0].score;
        s.appendChild(el('p', '', T.dailyScore + ' : ' + sc + ' ' + T.points));
        var row0 = el('div', 'row'), sh = el('button', 'primary', T.share);
        sh.onclick = function () {
          var d = S.meta.date.split('-').reverse().join('/');
          var txt = T.dailyShare.replace('{d}', d).replace('{s}', sc).replace('{n}', DAILY_TURNS);
          if (navigator.share) navigator.share({ text: txt }).catch(function () {});
          else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast(T.copied); });
          else toast(txt, 5000);
        };
        row0.appendChild(sh); s.appendChild(row0);
      } else {
        var ul = el('ul', 'rank');
        g.ranking().forEach(function (r, k) {
          var p = g.players[r.i], li = el('li', k === 0 ? 'first' : '');
          var left = el('span', '', (k === 0 ? '★ ' : '') + r.name);
          var det = [];
          if (p.penalty) det.push('−' + p.penalty + ' ' + T.penalty);
          if (p.endBonus) det.push('+' + p.endBonus + ' ' + T.endBonus);
          if (det.length) left.appendChild(el('small', '', det.join(' · ')));
          li.appendChild(left); li.appendChild(el('b', '', String(r.score)));
          ul.appendChild(li);
        });
        s.appendChild(ul);
      }
      var ais = g.players.filter(function (p) { return p.type === 'ai'; }), rk = g.ranking();
      var maxLv = ais.reduce(function (m, p) { return Math.max(m, p.level || 3); }, 0);
      if (S.meta.mode !== 'daily' && ais.length && maxLv < 8 && g.players[rk[0].i].type === 'human') {
        var nl = maxLv + 1, nb = el('button', 'primary wide', T.nextLevel.replace('{n}', nl).replace('{name}', T.levels[nl - 1]) + (lockedLevel(nl) ? ' 🔒' : ''));
        nb.onclick = function () {
          var mode = S.meta.mode;
          var go = function () {
            closeSheet();
            setup.mode = mode; $('#setup-title').textContent = T.setupTitle[mode];
            setup.players = g.players.map(function (p) { return p.type === 'ai' ? { name: p.name, type: 'ai', level: Math.min(8, (p.level || 3) + 1) } : { name: p.name, type: 'human' }; });
            renderPlayers(); show('setup');
          };
          if (lockedLevel(nl) && window.MondomoPremium) MondomoPremium.open(function (ok) { if (ok) go(); });
          else go();
        };
        s.appendChild(nb);
      }
      var row = el('div', 'row'), home = el('button', '', T.home), again = el('button', 'primary', T.replay);
      home.onclick = function () { closeSheet(); show('home'); refreshResume(); };
      again.onclick = function () { closeSheet(); openSetup(S.meta.mode); };
      row.appendChild(home); if (S.meta.mode !== 'daily') row.appendChild(again);
      s.appendChild(row);
    });
  }

  /* ---------- Menu de partie ---------- */
  $('#btn-menu').onclick = function () {
    sheet(function (s) {
      s.appendChild(el('h3', '', T.menu));
      var col = el('div', 'row'); col.style.flexDirection = 'column';
      var rules = el('button', '', T.rules), home = el('button', '', T.home), close = el('button', 'primary', T.close);
      rules.onclick = function () { openRules(); };
      home.onclick = function () { closeSheet(); stopClock(); clearTimeout(S.aiTimer); save(); if (S.salon && salonListen) { salonListen.close(); salonListen = null; } show('home'); refreshResume(); };
      close.onclick = closeSheet;
      col.appendChild(close); col.appendChild(rules); col.appendChild(home);
      s.appendChild(col);
    });
  };
  function openRules() {
    sheet(function (s) {
      s.appendChild(el('h3', '', T.rules));
      var ul = el('ul');
      T.rulesText.forEach(function (x) { ul.appendChild(el('li', '', x)); });
      s.appendChild(ul);
      var row = el('div', 'row'), c = el('button', 'primary', T.close);
      c.onclick = closeSheet; row.appendChild(c); s.appendChild(row);
    });
  }
  function openSettings() {
    sheet(function (s) {
      s.appendChild(el('h3', '', T.settingsTitle));
      if (window.MondomoPremium) {
        var pr = el('div', 'toggle'); pr.appendChild(el('span', '', '★ ' + MondomoPremium.label('settings')));
        var pb = el('button', hasPremium() ? '' : 'primary', hasPremium() ? MondomoPremium.label('active') : '★');
        pb.style.padding = '8px 16px'; pb.style.borderRadius = '10px';
        if (hasPremium()) pb.disabled = true; else pb.onclick = function () { MondomoPremium.open(function () { openSettings(); }); };
        pr.appendChild(pb); s.appendChild(pr);
      }
      var f = el('label', 'field'); f.appendChild(el('span', '', T.uiLang));
      var sel = el('select'); sel.innerHTML = '<option value="fr">Français</option><option value="en">English</option><option value="es">Español</option>';
      sel.value = settings.ui;
      sel.onchange = function () { settings.ui = sel.value; saveSettings(); applyTexts(); openSettings(); };
      f.appendChild(sel); s.appendChild(f);
      var tg = el('div', 'toggle'); tg.appendChild(el('span', '', T.bigText));
      var b = el('button', settings.big ? 'primary' : '', settings.big ? T.on : T.off);
      b.style.padding = '8px 16px'; b.style.borderRadius = '10px';
      b.onclick = function () { settings.big = !settings.big; saveSettings(); applyTexts(); openSettings(); };
      tg.appendChild(b); s.appendChild(tg);
      var tg2 = el('div', 'toggle'); tg2.appendChild(el('span', '', T.aiDefs));
      var b2 = el('button', settings.aiDefs ? 'primary' : '', settings.aiDefs ? T.on : T.off);
      b2.style.padding = '8px 16px'; b2.style.borderRadius = '10px';
      b2.onclick = function () { settings.aiDefs = !settings.aiDefs; saveSettings(); openSettings(); };
      tg2.appendChild(b2); s.appendChild(tg2);
      var tg5 = el('div', 'toggle'); tg5.appendChild(el('span', '', T.coachSet));
      var b5 = el('button', settings.coach ? 'primary' : '', settings.coach ? T.on : T.off);
      b5.style.padding = '8px 16px'; b5.style.borderRadius = '10px';
      b5.onclick = function () { settings.coach = !settings.coach; saveSettings(); openSettings(); };
      tg5.appendChild(b5); s.appendChild(tg5);
      var f3 = el('label', 'field'); f3.appendChild(el('span', '', T.rareWords));
      var sel3 = el('select'); sel3.innerHTML = '<option value="accept"></option><option value="vote"></option>';
      sel3.options[0].textContent = T.rareAccept; sel3.options[1].textContent = T.rareVote;
      sel3.value = settings.rare || 'accept';
      sel3.onchange = function () { settings.rare = sel3.value; saveSettings(); };
      f3.appendChild(sel3); s.appendChild(f3);
      s.appendChild(el('p', 'src', T.rareHelp));
      if (D && D.downloadAll) {
        var dlo = document.querySelector('#dict-lang option[value="' + (settings.dictLang || 'fr') + '"]');
        var f4 = el('div', 'toggle'); f4.appendChild(el('span', '', T.dlDefs + (dlo ? ' (' + dlo.textContent + ')' : '')));
        var b4 = el('button', '', T.dlGo); b4.style.padding = '8px 16px'; b4.style.borderRadius = '10px';
        b4.onclick = function () {
          var lang = settings.dictLang || 'fr';
          if (!D.offlineLangs[lang]) { b4.textContent = T.dlNotYet; return; }
          b4.disabled = true;
          D.downloadAll(lang, function (d, n) { b4.textContent = Math.round(100 * d / n) + ' %'; })
            .then(function () { b4.textContent = T.dlDone; }, function () { b4.disabled = false; b4.textContent = T.defOffline; });
        };
        f4.appendChild(b4); s.appendChild(f4);
      }
      var row = el('div', 'row'), c = el('button', 'primary', T.close);
      c.onclick = closeSheet; row.appendChild(c); s.appendChild(row);
    });
  }
  var CREDITS = [
    ['Français', 'Dicollecte, dictionnaire orthographique français (Olivier R.)', 'MPL 2.0'],
    ['English', 'SCOWL / Hunspell en_US (Kevin Atkinson et al.)', 'MIT, BSD'],
    ['Español', 'RLA-ES, diccionario español', 'MPL 1.1'],
    ['Português', 'VERO, verificador ortográfico (LibreOffice Brasil)', 'MPL 2.0'],
    ['Nederlands', 'OpenTaal', 'BSD-3-Clause'],
    ['Polski', 'SJP.PL', 'MPL 2.0'],
    ['Dansk', 'Stavekontrolden (Skippy)', 'MPL 1.1'],
    ['Türkçe', 'Hunspell tr (tdd-ai), formes attestées par wordfreq', 'MIT ; CC BY-SA 4.0'],
    ['Deutsch, Italiano, Svenska, Bahasa Indonesia', 'wordfreq (Robyn Speer), liste filtrée', 'CC BY-SA 4.0', true]
  ];
  function openAbout() {
    sheet(function (s) {
      s.appendChild(el('h3', '', T.about));
      s.appendChild(el('p', '', 'Mondomo ' + VERSION + ' — ' + T.aboutText));
      var ul = el('ul');
      CREDITS.forEach(function (c) { ul.appendChild(el('li', '', c[0] + ' : ' + c[1] + ' — ' + c[2] + (c[3] ? ' (' + T.provisional + ')' : ''))); });
      s.appendChild(ul);
      s.appendChild(el('p', '', T.defsCredit));
      s.appendChild(el('p', '', 'Les listes de mots dérivées de wordfreq sont diffusées sous licence CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0).'));
      var row = el('div', 'row'), c = el('button', 'primary', T.close);
      c.onclick = closeSheet; row.appendChild(c); s.appendChild(row);
    });
  }
  $('#btn-about').onclick = openAbout;
  $('#btn-rules').onclick = openRules;
  $('#btn-settings').onclick = openSettings;
  function refreshPremiumHome() {
    var b = $('#btn-premium'); if (!b) return;
    b.textContent = T.premiumHome;
    b.classList.toggle('hidden', !window.MondomoPremium || hasPremium());
  }
  if ($('#btn-premium')) $('#btn-premium').onclick = function () { if (window.MondomoPremium) MondomoPremium.open(function () { refreshPremiumHome(); }); };
  refreshPremiumHome();

  /* ---------- Sauvegarde ---------- */
  function save() {
    if (!S || S.salon) return;
    try {
      if (S.g.over) return clearSave();
      localStorage.setItem(SAVE_KEY, JSON.stringify({ game: S.g.serialize(), meta: S.meta, lastAction: S.lastAction || '' }));
    } catch (e) {}
  }
  function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} }
  function refreshResume() {
    var b = $('#btn-resume'), raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) {}
    b.classList.toggle('hidden', !raw);
    if (raw) {
      try { var d = JSON.parse(raw); $('#resume-info').textContent = T.setupTitle[d.meta.mode] || ''; } catch (e) {}
    }
  }
  $('#btn-resume').onclick = function () {
    var raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    var d = JSON.parse(raw), lang = JSON.parse(d.game).lang;
    ensureDict(lang, function () {
      var g = E.Game.restore(d.game);
      startGame(g, d.meta);
      S.lastAction = d.lastAction; render();
    });
  };

  /* ---------- Mode Salon : plateau sur la télé ---------- */
  var SA = window.MondomoSalon;
  function salonPush() {
    var sl = S.salon, g = S.g;
    sl.v++;
    SA.patch(sl.code, '', { state: { g: g.serialize(), v: sl.v, cells: S.lastCells || [], last: S.lastAction || '' }, status: g.over ? 'over' : 'play' })
      .catch(function () { toast(T.salonNet, 3500); });
  }
  function salonApply(room) {
    if (!room || !room.state || !S || !S.salon || S.salon.code !== room.code) return;
    var st = room.state;
    if (st.v <= S.salon.v) return;
    S.salon.v = st.v;
    var g = E.Game.restore(st.g);
    S.g = g; S.lastCells = st.cells || []; S.lastAction = st.last || '';
    S.revealed = false; S.handTurn = -1; S.pending = [];
    closeSheet();
    startTurn();
  }
  function openSalon(prefill) {
    if (!SA) return;
    sheet(function (s) {
      s.appendChild(el('h3', '', T.salon));
      s.appendChild(el('p', '', T.salonIntro.replace('{url}', SA.TV_URL.replace('https://', ''))));
      if (window.MondomoTvHelp) s.appendChild(MondomoTvHelp.addrBox(settings.ui, { notify: function (m) { toast(m); } }));
      if (window.MondomoTvHelp) {
        var hb = el('button', 'ghost wide', T.tvHelpBtn); hb.style.margin = '4px 0 14px';
        hb.onclick = function () { openTvHelp(function () { openSalon(code.value); }); };
        s.appendChild(hb);
      }
      var f = el('label', 'field'); f.appendChild(el('span', '', T.salonCode));
      var code = el('input'); code.maxLength = 4; code.autocapitalize = 'characters'; code.style.textTransform = 'uppercase';
      code.style.letterSpacing = '.3em'; code.style.fontSize = '1.4em'; code.value = prefill || '';
      f.appendChild(code); s.appendChild(f);
      var f2 = el('label', 'field'); f2.appendChild(el('span', '', T.salonNames));
      var names = el('input'); names.placeholder = T.salonNamesPh;
      try { names.value = localStorage.getItem('mondomo.salon.names') || ''; } catch (e) {}
      f2.appendChild(names); s.appendChild(f2);
      s.appendChild(el('p', 'src', T.salonHelp));
      var row = el('div', 'row'), c = el('button', '', T.cancel), ok = el('button', 'primary', T.salonJoin);
      var mk = el('button', 'ghost wide', T.salonCreate);
      mk.onclick = function () {
        var list = names.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 4);
        if (!list.length) list = [T.player];
        try { localStorage.setItem('mondomo.salon.names', list.join(', ')); } catch (e) {}
        mk.disabled = true;
        SA.create(settings.dictLang || 'fr').then(function (cd) { return SA.join(cd, list).then(function () { salonLobby(cd); }); },
          function () { mk.disabled = false; toast(T.salonNet, 3500); });
      };
      s.appendChild(mk);
      c.onclick = closeSheet;
      ok.onclick = function () {
        var cd = code.value.trim().toUpperCase(), list = names.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 4);
        if (!SA.validCode(cd)) return toast(T.salonBadCode);
        if (!list.length) list = [T.player];
        try { localStorage.setItem('mondomo.salon.names', list.join(', ')); } catch (e) {}
        ok.disabled = true;
        SA.join(cd, list).then(function () { salonLobby(cd); }, function (e) {
          ok.disabled = false;
          toast(e.message === 'absent' ? T.salonAbsent : e.message === 'started' ? T.salonStarted : T.salonNet, 3500);
        });
      };
      row.appendChild(c); row.appendChild(ok); s.appendChild(row);
    });
  }
  function openTvHelp(back) {
    sheet(function (s) {
      MondomoTvHelp.render(s, settings.ui, { notify: function (m) { toast(m); } });
      var row = el('div', 'row'), b = el('button', 'primary', back ? T.back : T.close);
      b.onclick = function () { if (back) back(); else closeSheet(); };
      row.appendChild(b); s.appendChild(row);
    });
  }
  var salonListen = null;
  function salonLobby(code) {
    var me = SA.devId(), box;
    if (salonListen) salonListen.close();
    sheet(function (s) {
      s.appendChild(el('h3', '', T.salon));
      var big = el('p', '', T.salonCodeIs + ' '); var b = el('b', '', code); b.style.fontSize = '1.8em'; b.style.letterSpacing = '.15em'; b.style.color = 'var(--accent)';
      big.appendChild(b); s.appendChild(big);
      box = el('div'); s.appendChild(box);
      var row = el('div', 'row'), q = el('button', '', T.quit);
      q.onclick = function () { if (salonListen) salonListen.close(); salonListen = null; closeSheet(); };
      row.appendChild(q); s.appendChild(row);
    });
    salonListen = SA.listen(code, function (room) {
      if (!room) return;
      room.code = code;
      if (room.status === 'play' || room.status === 'over') {
        if (!S || !S.salon || S.salon.code !== code) salonStart(room, code);
        else salonApply(room);
        return;
      }
      if (!box) return;
      box.innerHTML = '';
      var ps = Object.keys(room.players || {}).map(function (k) { return room.players[k]; }).sort(function (a, b) { return a.at - b.at; });
      var ul = el('ul');
      ps.forEach(function (p) { ul.appendChild(el('li', '', p.name + (p.dev === me ? ' ★' : ''))); });
      box.appendChild(el('p', '', T.salonWaiting));
      box.appendChild(ul);
      if (room.chief === me) {
        var f = el('label', 'field'); f.appendChild(el('span', '', T.dictLang));
        var sel = $('#dict-lang').cloneNode(true); sel.id = ''; sel.value = room.lang || 'fr';
        sel.onchange = function () { SA.put(code, 'lang', sel.value); };
        f.appendChild(sel); box.appendChild(f);
        var f2 = el('label', 'field'); f2.appendChild(el('span', '', T.salonAi));
        var ai = el('select'); ai.innerHTML = '<option value="0">0</option><option value="1">1</option><option value="2">2</option>';
        ai.value = String((room.cfg && room.cfg.ai) || 0);
        var lv = el('select'); lv.innerHTML = levelOptions((room.cfg && room.cfg.level) || 3).replace(/<option value="human">[^<]*<\/option>/, '');
        var saveCfg = function () {
          if (lockedLevel(lv.value)) { var want = lv.value; lv.value = '3';
            if (window.MondomoPremium) MondomoPremium.open(function (ok) { if (ok) { lv.innerHTML = levelOptions(want).replace(/<option value="human">[^<]*<\/option>/, ''); lv.value = want; SA.put(code, 'cfg', { ai: +ai.value, level: +want }); } }); }
          SA.put(code, 'cfg', { ai: +ai.value, level: +lv.value }); };
        ai.onchange = saveCfg; lv.onchange = saveCfg;
        f2.appendChild(ai); f2.appendChild(lv); box.appendChild(f2);
        var go = el('button', 'primary wide', T.start);
        go.onclick = function () {
          if (!ps.length) return;
          go.disabled = true;
          ensureDict(room.lang || 'fr', function () { salonCreateGame(code, room, ps); });
        };
        box.appendChild(go);
      } else box.appendChild(el('p', 'src', T.salonChief));
    }, function (err) { if (err === 'cancel') toast(T.salonNet); });
  }
  function salonCreateGame(code, room, ps) {
    var cfg = room.cfg || {}, seats = ps.map(function (p) { return { name: p.name, type: 'human', dev: p.dev }; });
    for (var i = 0; i < (cfg.ai || 0); i++) seats.push({ name: T.computer + (cfg.ai > 1 ? ' ' + (i + 1) : ''), type: 'ai', level: cfg.level || 3, dev: '' });
    var g = new E.Game({ lang: room.lang || 'fr', mode: 'classic', players: seats.map(function (p) { return { name: p.name, type: p.type, level: p.level }; }) });
    SA.patch(code, '', { seats: seats, state: { g: g.serialize(), v: 1, cells: [], last: '' }, status: 'play' })
      .catch(function () { toast(T.salonNet); });
  }
  function salonStart(room, code) {
    var me = SA.devId(), mine = {};
    (room.seats || []).forEach(function (p, i) { if (p.dev === me) mine[i] = true; });
    ensureDict(room.lang || 'fr', function () {
      var g = E.Game.restore(room.state.g);
      closeSheet();
      S = { g: g, meta: { mode: 'salon' }, hand: [], order: [], pending: [], selected: null, revealed: false, aiTimer: null, clock: null, handTurn: -1,
            salon: { code: code, mine: mine, v: room.state.v, host: room.host === me } };
      S.lastCells = room.state.cells || []; S.lastAction = room.state.last || '';
      buildBoard(); show('game'); startTurn();
      if (!Object.keys(mine).length) toast(T.salonSpectator, 3500);
    });
  }
  $('#btn-salon').onclick = function () { openSalon(''); };
  (function () {
    var m = /[?&]salon=([A-Za-z]{4})/.exec(location.search);
    if (m) setTimeout(function () { openSalon(m[1].toUpperCase()); }, 300);
  })();

  /* ---------- Accueil ---------- */
  document.querySelectorAll('[data-mode]').forEach(function (b) {
    b.onclick = function () { openSetup(b.getAttribute('data-mode')); };
  });
  $('#overlay').addEventListener('click', function (ev) { if (ev.target.id === 'overlay' && !S) closeSheet(); });
  window.addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', function () { if (document.hidden) save(); });

  // Bouton retour Android : ferme la fenêtre ouverte, sinon revient à l'accueil
  try {
    var CapApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
    if (CapApp) CapApp.addListener('backButton', function () {
      if (!$('#overlay').classList.contains('hidden') && !(S && !S.g.over && S.g.players[S.g.current].type === 'human' && humans() > 1 && !S.revealed)) return closeSheet();
      if ($('#game').classList.contains('active')) { stopClock(); if (S) { clearTimeout(S.aiTimer); save(); } show('home'); refreshResume(); return; }
      if ($('#setup').classList.contains('active')) return show('home');
      CapApp.exitApp();
    });
  } catch (e) {}
  // version web : jeu hors connexion
  try {
    var native = window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform();
    window.MondomoToast = toast;
    window.MondomoPremiumLang = function () { return settings.ui; };
    if (window.MondomoPremium) {
      MondomoPremium.onChange(function () { refreshPremiumHome(); if ($('#setup').classList.contains('active')) renderPlayers(); });
      MondomoPremium.init();
    }
    if (!native && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js');
  } catch (e) {}
  applyTexts();
  window.MondomoApp = { get state() { return S; }, version: VERSION };
})();
