/* Mondomo — moteur de jeu et intelligence artificielle.
   Règles originales : plateau 11x11, chevalet de 8 lettres, bonus Mondomo pour 7 ou 8 lettres posées. */
(function (G) {
  'use strict';

  var SIZE = 11, RACK = 8, JOKER = -1;
  var CENTER = 5;
  // . normal | d lettre x2 | t lettre x3 | D mot x2 | T mot x3 | * centre (mot x2)
  var LAYOUT = [
    '..d..T..d..',
    '.t..D.D..t.',
    'd....d....d',
    '...t...t...',
    '.D..d.d..D.',
    'T.d..*..d.T',
    '.D..d.d..D.',
    '...t...t...',
    'd....d....d',
    '.t..D.D..t.',
    '..d..T..d..'
  ];
  var BONUS_7 = 20, BONUS_8 = 50, EXCHANGE_MIN = 8;

  /* ---------- Hasard reproductible ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashString(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  /* ---------- Dictionnaire (graphe de mots compressé) ---------- */
  function b64ToU32(b64) {
    var bin;
    if (typeof atob === 'function') bin = atob(b64);
    else bin = Buffer.from(b64, 'base64').toString('binary');
    var n = bin.length, bytes = new Uint8Array(n);
    for (var i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
    return new Uint32Array(bytes.buffer);
  }
  var dictCache = {};
  function Dict(data) {
    this.lang = data.lang;
    this.alphabet = data.alphabet.split('');
    this.n = this.alphabet.length;
    this.index = {};
    for (var i = 0; i < this.n; i++) this.index[this.alphabet[i]] = i;
    this.counts = data.counts;
    this.values = data.values;
    this.jokers = data.jokers;
    this.words = data.words;
    this.a = b64ToU32(data.dawg);
    this.ALL = (this.n >= 31) ? -1 : ((1 << this.n) - 1);
  }
  // renvoie l'arête (non nulle) pour la lettre l depuis la position p, ou 0
  Dict.prototype.step = function (p, l) {
    if (!p) return 0;
    var a = this.a;
    for (;;) {
      var e = a[p];
      if ((e & 63) === l) return e;
      if (e & 128) return 0;
      p++;
    }
  };
  Dict.prototype.hasIdx = function (arr) {
    var p = 1, e = 0;
    for (var i = 0; i < arr.length; i++) {
      e = this.step(p, arr[i]);
      if (!e) return false;
      p = e >>> 8;
    }
    return arr.length > 0 && !!(e & 64);
  };
  Dict.prototype.has = function (word) {
    var arr = [];
    for (var i = 0; i < word.length; i++) {
      var k = this.index[word[i]];
      if (k === undefined) return false;
      arr.push(k);
    }
    return this.hasIdx(arr);
  };
  Dict.prototype.toStr = function (arr) {
    var s = '';
    for (var i = 0; i < arr.length; i++) s += this.alphabet[arr[i]];
    return s;
  };
  function loadDict(lang) {
    if (dictCache[lang]) return dictCache[lang];
    var store = (G.MONDOMO_DICTS || (typeof window !== 'undefined' && window.MONDOMO_DICTS) || {});
    if (!store[lang]) throw new Error('Dictionnaire absent : ' + lang);
    dictCache[lang] = new Dict(store[lang]);
    return dictCache[lang];
  }

  /* ---------- Partie ---------- */
  function Game(opts) {
    opts = opts || {};
    this.lang = opts.lang || 'fr';
    this.dict = loadDict(this.lang);
    this.mode = opts.mode || 'classic';
    this.seed = (opts.seed === undefined) ? Math.floor(Math.random() * 4294967296) : (opts.seed >>> 0);
    this.size = SIZE;
    this.board = new Array(SIZE * SIZE).fill(null);
    this.players = (opts.players || [{ name: 'Joueur', type: 'human' }]).map(function (p) {
      return { name: p.name, type: p.type || 'human', level: p.level || 3, rack: [], score: 0, timeLeft: p.timeLeft || 0 };
    });
    this.current = 0;
    this.turn = 0;
    this.passes = 0;
    this.history = [];
    this.over = false;
    this.maxTurns = opts.maxTurns || 0; // défi du jour : nombre de coups limité
    this.endReason = '';
    var r = rng(this.seed);
    var bag = [];
    var d = this.dict;
    for (var i = 0; i < d.n; i++) for (var k = 0; k < d.counts[i]; k++) bag.push(i);
    for (var j = 0; j < d.jokers; j++) bag.push(JOKER);
    for (var m = bag.length - 1; m > 0; m--) { var x = Math.floor(r() * (m + 1)); var t = bag[m]; bag[m] = bag[x]; bag[x] = t; }
    this.bag = bag;
    this.rngState = r;
    for (var p = 0; p < this.players.length; p++) this.refill(p);
  }
  Game.prototype.totalTiles = function () {
    var d = this.dict, s = d.jokers;
    for (var i = 0; i < d.n; i++) s += d.counts[i];
    return s;
  };
  Game.prototype.refill = function (pi) {
    var rack = this.players[pi].rack;
    while (rack.length < RACK && this.bag.length) rack.push(this.bag.pop());
  };
  Game.prototype.at = function (r, c) {
    if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return undefined;
    return this.board[r * SIZE + c];
  };
  Game.prototype.bonus = function (r, c) { return LAYOUT[r][c]; };
  Game.prototype.isEmptyBoard = function () {
    for (var i = 0; i < this.board.length; i++) if (this.board[i]) return false;
    return true;
  };
  Game.prototype.letterValue = function (cell) { return cell.b ? 0 : this.dict.values[cell.l]; };

  // placements : [{r, c, l, b}] ; b = vrai si joker
  Game.prototype.evaluate = function (placements) {
    var self = this, d = this.dict;
    if (!placements || !placements.length) return { ok: false, error: 'empty' };
    var tmp = {};
    for (var i = 0; i < placements.length; i++) {
      var p = placements[i];
      if (p.r < 0 || p.c < 0 || p.r >= SIZE || p.c >= SIZE) return { ok: false, error: 'outside' };
      if (this.board[p.r * SIZE + p.c]) return { ok: false, error: 'occupied' };
      var key = p.r * SIZE + p.c;
      if (tmp[key]) return { ok: false, error: 'occupied' };
      if (p.l < 0 || p.l >= d.n) return { ok: false, error: 'letter' };
      tmp[key] = { l: p.l, b: !!p.b };
    }
    var sameRow = placements.every(function (p) { return p.r === placements[0].r; });
    var sameCol = placements.every(function (p) { return p.c === placements[0].c; });
    if (!sameRow && !sameCol) return { ok: false, error: 'line' };
    var get = function (r, c) {
      if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return null;
      return self.board[r * SIZE + c] || tmp[r * SIZE + c] || null;
    };
    var dir; // 0 horizontal, 1 vertical
    if (placements.length === 1) {
      var p0 = placements[0];
      var h = get(p0.r, p0.c - 1) || get(p0.r, p0.c + 1);
      dir = h ? 0 : 1;
    } else dir = sameRow ? 0 : 1;
    var dr = dir ? 1 : 0, dc = dir ? 0 : 1;
    // continuité
    var sorted = placements.slice().sort(function (a, b) { return dir ? a.r - b.r : a.c - b.c; });
    var first = sorted[0], last = sorted[sorted.length - 1];
    for (var r = first.r, c = first.c; r <= last.r && c <= last.c; r += dr, c += dc) {
      if (!get(r, c)) return { ok: false, error: 'gap' };
    }
    var empty = this.isEmptyBoard();
    if (empty) {
      var onCenter = placements.some(function (p) { return p.r === CENTER && p.c === CENTER; });
      if (!onCenter) return { ok: false, error: 'center' };
      if (placements.length < 2) return { ok: false, error: 'short' };
    } else {
      var touches = placements.some(function (p) {
        return self.at(p.r - 1, p.c) || self.at(p.r + 1, p.c) || self.at(p.r, p.c - 1) || self.at(p.r, p.c + 1);
      });
      if (!touches) return { ok: false, error: 'connect' };
    }
    var words = [];
    var readWord = function (r0, c0, ddr, ddc) {
      var r = r0, c = c0;
      while (get(r - ddr, c - ddc)) { r -= ddr; c -= ddc; }
      var cells = [];
      while (get(r, c)) { cells.push({ r: r, c: c, cell: get(r, c), fresh: !!tmp[r * SIZE + c] }); r += ddr; c += ddc; }
      return cells;
    };
    var scoreCells = function (cells) {
      var sum = 0, mult = 1;
      for (var i = 0; i < cells.length; i++) {
        var x = cells[i], v = self.letterValue(x.cell);
        if (x.fresh) {
          var bo = LAYOUT[x.r][x.c];
          if (bo === 'd') v *= 2; else if (bo === 't') v *= 3;
          else if (bo === 'D' || bo === '*') mult *= 2; else if (bo === 'T') mult *= 3;
        }
        sum += v;
      }
      return sum * mult;
    };
    var main = readWord(first.r, first.c, dr, dc);
    if (main.length >= 2) words.push(main);
    for (var k = 0; k < placements.length; k++) {
      var q = placements[k];
      var cross = readWord(q.r, q.c, dc, dr);
      if (cross.length >= 2) words.push(cross);
    }
    if (!words.length) return { ok: false, error: 'short' };
    var total = 0, out = [], invalid = [];
    for (var w = 0; w < words.length; w++) {
      var arr = words[w].map(function (x) { return x.cell.l; });
      var str = d.toStr(arr);
      var s = scoreCells(words[w]);
      if (!d.hasIdx(arr)) invalid.push(str);
      out.push({ word: str, score: s, cells: words[w].map(function (x) { return [x.r, x.c]; }) });
      total += s;
    }
    var bonus = placements.length >= 8 ? BONUS_8 : (placements.length === 7 ? BONUS_7 : 0);
    total += bonus;
    if (invalid.length) return { ok: false, error: 'word', invalid: invalid, words: out, score: total, bonus: bonus };
    return { ok: true, words: out, score: total, bonus: bonus, dir: dir };
  };

  // vérifie que les lettres posées viennent bien du chevalet du joueur
  Game.prototype.rackHas = function (pi, placements) {
    var rack = this.players[pi].rack.slice();
    for (var i = 0; i < placements.length; i++) {
      var p = placements[i];
      var want = p.b ? JOKER : p.l;
      var k = rack.indexOf(want);
      if (k < 0) return false;
      rack.splice(k, 1);
    }
    return true;
  };

  Game.prototype.play = function (placements) {
    if (this.over) return { ok: false, error: 'over' };
    var pi = this.current;
    if (!this.rackHas(pi, placements)) return { ok: false, error: 'rack' };
    var ev = this.evaluate(placements);
    if (!ev.ok) return ev;
    var rack = this.players[pi].rack;
    for (var i = 0; i < placements.length; i++) {
      var p = placements[i];
      this.board[p.r * SIZE + p.c] = { l: p.l, b: !!p.b, by: pi, t: this.turn };
      rack.splice(rack.indexOf(p.b ? JOKER : p.l), 1);
    }
    this.players[pi].score += ev.score;
    this.refill(pi);
    this.passes = 0;
    this.history.push({ player: pi, type: 'play', words: ev.words.map(function (w) { return w.word; }), score: ev.score, tiles: placements.length, turn: this.turn });
    if (!rack.length && !this.bag.length) this.finish('out', pi);
    else this.next();
    return ev;
  };
  Game.prototype.exchange = function (indices) {
    if (this.over) return { ok: false, error: 'over' };
    if (this.bag.length < EXCHANGE_MIN) return { ok: false, error: 'bag' };
    var pi = this.current, rack = this.players[pi].rack;
    var sorted = indices.slice().sort(function (a, b) { return b - a; });
    if (!sorted.length) return { ok: false, error: 'empty' };
    var out = [];
    for (var i = 0; i < sorted.length; i++) out.push(rack.splice(sorted[i], 1)[0]);
    this.refill(pi);
    for (var j = 0; j < out.length; j++) {
      var x = Math.floor(this.rngState() * (this.bag.length + 1));
      this.bag.splice(x, 0, out[j]);
    }
    this.passes++;
    this.history.push({ player: pi, type: 'exchange', count: out.length, turn: this.turn });
    this.afterPass();
    return { ok: true };
  };
  Game.prototype.pass = function () {
    if (this.over) return { ok: false, error: 'over' };
    this.passes++;
    this.history.push({ player: this.current, type: 'pass', turn: this.turn });
    this.afterPass();
    return { ok: true };
  };
  Game.prototype.afterPass = function () {
    if (this.passes >= 2 * this.players.length) this.finish('passes', -1);
    else this.next();
  };
  Game.prototype.next = function () {
    this.turn++;
    if (this.maxTurns && this.turn >= this.maxTurns) { this.finish('turns', -1); return; }
    this.current = (this.current + 1) % this.players.length;
  };
  Game.prototype.rackValue = function (rack) {
    var s = 0, v = this.dict.values;
    for (var i = 0; i < rack.length; i++) if (rack[i] !== JOKER) s += v[rack[i]];
    return s;
  };
  Game.prototype.finish = function (reason, finisher) {
    this.over = true;
    this.endReason = reason;
    if (this.mode === 'daily') return;
    var bonus = 0;
    for (var i = 0; i < this.players.length; i++) {
      var v = this.rackValue(this.players[i].rack);
      this.players[i].score -= v;
      this.players[i].penalty = v;
      bonus += v;
    }
    if (finisher >= 0) { this.players[finisher].score += bonus; this.players[finisher].endBonus = bonus; }
  };
  Game.prototype.timeOut = function (pi) {
    if (this.over) return;
    this.history.push({ player: pi, type: 'timeout', turn: this.turn });
    this.finish('time', -1);
  };
  Game.prototype.ranking = function () {
    return this.players.map(function (p, i) { return { i: i, name: p.name, score: p.score }; })
      .sort(function (a, b) { return b.score - a.score; });
  };

  /* ---------- Sauvegarde ---------- */
  Game.prototype.serialize = function () {
    return JSON.stringify({
      v: 1, lang: this.lang, mode: this.mode, seed: this.seed, board: this.board, players: this.players,
      current: this.current, turn: this.turn, passes: this.passes, history: this.history, over: this.over,
      maxTurns: this.maxTurns, endReason: this.endReason, bag: this.bag
    });
  };
  Game.restore = function (json) {
    var s = JSON.parse(json);
    var g = new Game({ lang: s.lang, mode: s.mode, seed: s.seed, players: s.players.map(function (p) { return { name: p.name, type: p.type, level: p.level }; }) });
    g.board = s.board; g.players = s.players; g.current = s.current; g.turn = s.turn; g.passes = s.passes;
    g.history = s.history; g.over = s.over; g.maxTurns = s.maxTurns; g.endReason = s.endReason; g.bag = s.bag;
    g.rngState = rng((s.seed ^ (s.turn * 2654435761)) >>> 0);
    return g;
  };

  /* ---------- Générateur de coups (Appel & Jacobson) ---------- */
  function genMoves(game, rack) {
    var d = game.dict, N = SIZE, moves = [], seen = {};
    var counts = new Array(d.n).fill(0), jokers = 0;
    for (var i = 0; i < rack.length; i++) { if (rack[i] === JOKER) jokers++; else counts[rack[i]]++; }
    var emptyBoard = game.isEmptyBoard();

    for (var dir = 0; dir < 2; dir++) {
      // grille vue dans le sens de lecture : ligne = r, colonne = c
      var cellAt = function (r, c) {
        if (r < 0 || c < 0 || r >= N || c >= N) return null;
        return dir ? game.board[c * N + r] : game.board[r * N + c];
      };
      for (var row = 0; row < N; row++) {
        // contrôles croisés
        var mask = new Array(N), anchor = new Array(N);
        for (var col = 0; col < N; col++) {
          anchor[col] = false;
          if (cellAt(row, col)) { mask[col] = 0; continue; }
          var up = cellAt(row - 1, col), down = cellAt(row + 1, col);
          anchor[col] = emptyBoard ? (row === CENTER && col === CENTER) :
            !!(up || down || cellAt(row, col - 1) || cellAt(row, col + 1));
          if (!up && !down) { mask[col] = d.ALL; continue; }
          var pre = [], suf = [], r2 = row - 1;
          while (cellAt(r2, col)) { pre.unshift(cellAt(r2, col).l); r2--; }
          r2 = row + 1;
          while (cellAt(r2, col)) { suf.push(cellAt(r2, col).l); r2++; }
          var m = 0;
          for (var L = 0; L < d.n; L++) {
            if (d.hasIdx(pre.concat([L], suf))) m |= (1 << L);
          }
          mask[col] = m;
        }
        var placed = [];
        var record = function () {
          if (!placed.length) return;
          var pl = placed.map(function (p) {
            return dir ? { r: p.c, c: row, l: p.l, b: p.b } : { r: row, c: p.c, l: p.l, b: p.b };
          });
          var key = pl.map(function (p) { return p.r + ':' + p.c + ':' + p.l + (p.b ? '*' : ''); }).sort().join('|');
          if (seen[key]) return;
          seen[key] = 1;
          var ev = game.evaluate(pl);
          if (ev.ok) moves.push({ placements: pl, score: ev.score, words: ev.words, dir: dir });
        };
        var extendRight = function (p, term, col, anchorCol, len) {
          if (col >= N || !cellAt(row, col)) {
            if (term && col > anchorCol && placed.length && len >= 2) record();
          }
          if (col >= N) return;
          var occ = cellAt(row, col);
          if (occ) {
            var e = d.step(p, occ.l);
            if (e) extendRight(e >>> 8, !!(e & 64), col + 1, anchorCol, len + 1);
            return;
          }
          if (!p) return;
          var q = p, a = d.a;
          for (;;) {
            var ed = a[q], L = ed & 63;
            if (mask[col] & (1 << L)) {
              if (counts[L] > 0) {
                counts[L]--; placed.push({ c: col, l: L, b: false });
                extendRight(ed >>> 8, !!(ed & 64), col + 1, anchorCol, len + 1);
                placed.pop(); counts[L]++;
              }
              if (jokers > 0) {
                jokers--; placed.push({ c: col, l: L, b: true });
                extendRight(ed >>> 8, !!(ed & 64), col + 1, anchorCol, len + 1);
                placed.pop(); jokers++;
              }
            }
            if (ed & 128) break;
            q++;
          }
        };
        var leftPart = function (p, limit, anchorCol, leftLen) {
          // la partie gauche occupe les cases anchorCol-leftLen .. anchorCol-1
          extendRight(p, false, anchorCol, anchorCol, leftLen);
          if (limit <= 0 || !p) return;
          var q = p, a = d.a;
          for (;;) {
            var ed = a[q], L = ed & 63;
            if (counts[L] > 0) {
              counts[L]--; placed.push({ c: -1, l: L, b: false });
              leftPart(ed >>> 8, limit - 1, anchorCol, leftLen + 1);
              placed.pop(); counts[L]++;
            }
            if (jokers > 0) {
              jokers--; placed.push({ c: -1, l: L, b: true });
              leftPart(ed >>> 8, limit - 1, anchorCol, leftLen + 1);
              placed.pop(); jokers++;
            }
            if (ed & 128) break;
            q++;
          }
        };
        for (var ac = 0; ac < N; ac++) {
          if (!anchor[ac]) continue;
          if (cellAt(row, ac - 1)) {
            // préfixe déjà sur le plateau
            var start = ac - 1;
            while (cellAt(row, start - 1)) start--;
            var p = 1, ok = true;
            for (var cc = start; cc < ac; cc++) {
              var e = d.step(p, cellAt(row, cc).l);
              if (!e) { ok = false; break; }
              p = e >>> 8;
            }
            if (ok) extendRight(p, false, ac, ac, ac - start);
          } else {
            var limit = 0, cc2 = ac - 1;
            while (cc2 >= 0 && !cellAt(row, cc2) && !anchor[cc2]) { limit++; cc2--; }
            // fixe les colonnes de la partie gauche au moment de l'enregistrement
            leftPartWrap(ac, limit);
          }
        }
        function leftPartWrap(ac, limit) {
          var base = placed.length;
          var origRecord = record;
          // on corrige les colonnes des lettres de gauche (c=-1) avant d'enregistrer
          record = function () {
            var nLeft = 0;
            for (var i = base; i < placed.length; i++) if (placed[i].c === -1) nLeft++;
            var saved = [], k = 0;
            for (var j = base; j < placed.length; j++) {
              if (placed[j].c === -1) { saved.push(j); placed[j].c = ac - nLeft + k; k++; }
            }
            origRecord();
            for (var s = 0; s < saved.length; s++) placed[saved[s]].c = -1;
          };
          leftPart(1, limit, ac, 0);
          record = origRecord;
        }
      }
    }
    return moves;
  }

  /* ---------- Choix du coup selon le niveau ---------- */
  var VOWELS = { fr: 'AEIOUY', en: 'AEIOU', es: 'AEIOU', pt: 'AEIOU', it: 'AEIOU', de: 'AEIOUÄÖÜ', nl: 'AEIOU', pl: 'AĄEĘIOÓUY', sv: 'AEIOUYÅÄÖ', da: 'AEIOUYÆØÅ', tr: 'AEIİOÖUÜ', id: 'AEIOU' };
  function leaveValue(game, rack) {
    var d = game.dict, v = VOWELS[game.lang] || 'AEIOU', nv = 0, nc = 0, s = 0, seen = {};
    for (var i = 0; i < rack.length; i++) {
      var l = rack[i];
      if (l === JOKER) { s += 18; continue; }
      var ch = d.alphabet[l];
      if (v.indexOf(ch) >= 0) nv++; else nc++;
      if (seen[l]) s -= 4; seen[l] = 1;
      if (d.values[l] >= 8) s -= 3;
    }
    if (rack.length) s -= 3 * Math.abs(nv - Math.round((nv + nc) * 0.4));
    var q = d.index.Q;
    if (q !== undefined && rack.indexOf(q) >= 0 && rack.indexOf(d.index.U) < 0) s -= 8;
    return s;
  }
  function opensTriple(game, mv) {
    // une case "mot x3" libre devient accessible à côté du coup joué
    var risk = 0;
    for (var i = 0; i < mv.placements.length; i++) {
      var p = mv.placements[i];
      var nb = [[p.r - 1, p.c], [p.r + 1, p.c], [p.r, p.c - 1], [p.r, p.c + 1]];
      for (var k = 0; k < nb.length; k++) {
        var r = nb[k][0], c = nb[k][1];
        if (r >= 0 && c >= 0 && r < SIZE && c < SIZE && !game.at(r, c) && LAYOUT[r][c] === 'T') risk += 6;
      }
    }
    return risk;
  }
  function remainingRack(rack, mv) {
    var r = rack.slice();
    for (var i = 0; i < mv.placements.length; i++) {
      var p = mv.placements[i];
      var k = r.indexOf(p.b ? JOKER : p.l);
      if (k >= 0) r.splice(k, 1);
    }
    return r;
  }
  function chooseMove(game, level, rand, exclude) {
    rand = rand || Math.random;
    var pi = game.current, rack = game.players[pi].rack;
    var moves = genMoves(game, rack);
    if (exclude) {
      var kept = moves.filter(function (m) { return !m.words.some(function (w) { return exclude[w.word]; }); });
      if (kept.length) moves = kept;
    }
    if (!moves.length) return null;
    moves.sort(function (a, b) { return a.score - b.score; });
    var n = moves.length;
    var mainLen = function (m) { return m.words[0] ? m.words[0].word.length : 0; };
    var pickRange = function (lo, hi, maxLen) {
      var pool = moves.slice(Math.floor(n * lo), Math.max(Math.floor(n * lo) + 1, Math.ceil(n * hi)));
      if (maxLen) {
        var f = pool.filter(function (m) { return mainLen(m) <= maxLen; });
        if (f.length) pool = f;
      }
      return pool[Math.floor(rand() * pool.length)];
    };
    switch (level) {
      case 1: return pickRange(0, 0.4, 4);
      case 2: return pickRange(0.2, 0.5, 5);
      case 3: return pickRange(0.4, 0.7, 7);
      case 4: return pickRange(0.65, 0.85);
      case 5: return moves.slice(-5)[Math.floor(rand() * Math.min(5, n))];
      default: {
        var best = null, bestV = -1e9, endgame = !game.bag.length;
        for (var i = 0; i < n; i++) {
          var m = moves[i];
          var val = m.score;
          if (!endgame) val += (level >= 6 ? 0.5 : 0) * leaveValue(game, remainingRack(rack, m));
          if (level >= 7) val -= opensTriple(game, m) * (level >= 8 ? 1 : 0.6);
          if (endgame && remainingRack(rack, m).length === 0) val += 2 * game.players.reduce(function (s, p, k) { return k === pi ? s : s + game.rackValue(p.rack); }, 0);
          if (val > bestV) { bestV = val; best = m; }
        }
        return best;
      }
    }
  }
  // joue un tour complet pour le joueur courant (IA) ; renvoie ce qui a été fait
  function aiTurn(game, level, rand, opts) {
    opts = opts || {};
    var mv = opts.move !== undefined ? opts.move : chooseMove(game, level, rand, opts.exclude);
    var rack = game.players[game.current].rack;
    if (mv && !(level >= 6 && mv.score < 8 && game.bag.length >= EXCHANGE_MIN && leaveValue(game, rack) < -10)) {
      var res = game.play(mv.placements);
      return { type: 'play', move: mv, result: res };
    }
    if (game.bag.length >= EXCHANGE_MIN) {
      // échange les lettres les moins utiles (doublons, lettres chères)
      var idx = rack.map(function (l, i) { return i; }).filter(function (i) {
        var l = rack[i];
        if (l === JOKER) return false;
        return game.dict.values[l] >= 5 || rack.indexOf(l) !== i;
      });
      if (!idx.length) idx = [0, 1, 2].filter(function (i) { return i < rack.length && rack[i] !== JOKER; });
      if (idx.length) { game.exchange(idx); return { type: 'exchange', count: idx.length }; }
    }
    game.pass();
    return { type: 'pass' };
  }

  /* ---------- Défi du jour ---------- */
  function dailySeed(dateStr, lang) { return hashString('mondomo-' + lang + '-' + dateStr); }

  var API = {
    SIZE: SIZE, RACK: RACK, JOKER: JOKER, CENTER: CENTER, LAYOUT: LAYOUT, BONUS_7: BONUS_7, BONUS_8: BONUS_8,
    EXCHANGE_MIN: EXCHANGE_MIN, Game: Game, Dict: Dict, loadDict: loadDict, genMoves: genMoves,
    chooseMove: chooseMove, aiTurn: aiTurn, leaveValue: leaveValue, rng: rng, dailySeed: dailySeed, hashString: hashString
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  G.MondomoEngine = API;
})(typeof window !== 'undefined' ? window : globalThis);
