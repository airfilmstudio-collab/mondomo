/* Mondomo — définitions des mots (Wiktionnaire / Wiktionary, licence CC BY-SA)
   Recherche en ligne, mise en cache sur l'appareil. Exporté : window.MondomoDefs */
(function () {
  'use strict';
  var UA = 'Mondomo/1.0 (https://airfilmstudio-collab.github.io/mondomo/)';
  var CACHE_KEY = 'mondomo.defs.v2', MAX_CACHE = 600;
  try { localStorage.removeItem('mondomo.defs.v1'); } catch (e) {}
  var cache = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { cache = {}; }
  function saveCache() {
    try {
      var keys = Object.keys(cache);
      if (keys.length > MAX_CACHE) keys.slice(0, keys.length - MAX_CACHE).forEach(function (k) { delete cache[k]; });
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (e) {}
  }

  /* ---------- Écriture accentuée (les dictionnaires du jeu sont sans accents) ---------- */
  var accLoading = {};
  function loadAccents(lang) {
    if (window.MONDOMO_ACCENTS && window.MONDOMO_ACCENTS[lang]) return Promise.resolve(window.MONDOMO_ACCENTS[lang]);
    if (['fr', 'es', 'pt', 'it', 'de', 'sv', 'nl', 'da', 'tr'].indexOf(lang) < 0) return Promise.resolve(null);
    if (!accLoading[lang]) accLoading[lang] = new Promise(function (res) {
      var s = document.createElement('script');
      s.src = 'dict/acc_' + lang + '.js';
      s.onload = function () { res((window.MONDOMO_ACCENTS || {})[lang] || null); };
      s.onerror = function () { res(null); };
      document.head.appendChild(s);
    });
    return accLoading[lang];
  }
  function decodeDawg(acc) {
    if (acc._arr) return acc._arr;
    var bin = atob(acc.dawg), n = bin.length >> 2, arr = new Uint32Array(n);
    for (var i = 0; i < n; i++) arr[i] = (bin.charCodeAt(4 * i) | (bin.charCodeAt(4 * i + 1) << 8) | (bin.charCodeAt(4 * i + 2) << 16) | (bin.charCodeAt(4 * i + 3) << 24)) >>> 0;
    acc._arr = arr; return arr;
  }
  function accentVariants(acc, W) {
    if (!acc) return [];
    var arr = decodeDawg(acc), A = acc.alphabet, F = acc.folds, out = [];
    var chars = Array.from ? Array.from(A) : A.split('');
    (function go(p, i, s) {
      if (!p || out.length > 4) return;
      for (;;) {
        var e = arr[p], k = e & 63, f = F[k];
        if (W.substr(i, f.length) === f) {
          var j = i + f.length;
          if (j === W.length) { if (e & 64) out.push(s + chars[k]); }
          else go(e >>> 8, j, s + chars[k]);
        }
        if (e & 128) break;
        p++;
      }
    })(1, 0, '');
    return out;
  }
  function plainLower(W, lang) {
    if (lang === 'tr') return W.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
    return W.toLowerCase();
  }
  // écritures possibles d'un mot du jeu, la plus probable d'abord
  function spellings(W, lang) {
    return loadAccents(lang).then(function (acc) {
      var v = accentVariants(acc, W), base = plainLower(W, lang), list = v.slice();
      if (list.indexOf(base) < 0) list.push(base);
      if (lang === 'de') list = list.concat(list.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }));
      return list.filter(function (w, i) { return list.indexOf(w) === i; }).slice(0, 6);
    });
  }

  /* ---------- Réseau ---------- */
  function getJSON(url, ms) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 4000);
    return fetch(url, { headers: { 'Api-User-Agent': UA }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { clearTimeout(timer); if (r.status === 404) return null; if (!r.ok) throw new Error('http ' + r.status); return r.json(); },
            function (e) { clearTimeout(timer); throw e; });
  }
  function wikitext(host, title, ms) {
    var u = 'https://' + host + '/w/api.php?action=parse&prop=wikitext&redirects=1&formatversion=2&format=json&origin=*&page=' + encodeURIComponent(title);
    return getJSON(u, ms).then(function (j) { return j && j.parse ? { title: j.parse.title, text: j.parse.wikitext } : null; });
  }

  /* ---------- Nettoyage du wikitexte ---------- */
  var LINK_TPL = /^(lien|l|w|lien web|ébauche-déf|m|mention|term|lien-ancre-étym)$/i;
  function cleanWiki(s) {
    s = s.replace(/<ref[^>]*\/>/g, '').replace(/<ref[\s\S]*?<\/ref>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    for (var guard = 0; guard < 6 && /\{\{/.test(s); guard++) {
      s = s.replace(/\{\{([^{}]*)\}\}/g, function (m, inner) {
        var parts = inner.split('|'), name = parts[0].trim();
        if (LINK_TPL.test(name)) return (parts[1] || '').trim();
        if (/^(term|terme|région|registre|figuré|familier|vieilli|rare|soutenu|populaire|argot|sens figuré|par extension|botanique|zoologie|cuisine|marine|musique|médecine|droit|sport|informatique|géographie|histoire)$/i.test(name)) return '(' + name + ') ';
        if (/^[a-zé ]{3,24}$/i.test(name) && parts.length <= 2 && (!parts[1] || /^[a-z]{2,3}$/.test(parts[1].trim()))) return '(' + name + ') ';
        return '';
      });
    }
    s = s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').replace(/<[^>]+>/g, '');
    s = s.replace(/\s+/g, ' ').replace(/\(\s*\)/g, '').replace(/^\s*[:;,.]\s*/, '').trim();
    return s;
  }
  function firstLinkTarget(line) {
    var m = line.match(/\{\{(?:lien|l|m)\|([^|}]+)/) || line.match(/\[\[([^\]|#]+)/);
    return m ? m[1].trim() : null;
  }

  /* ---------- Wiktionnaire (français) ---------- */
  function parseFr(text, lang) {
    var lines = text.split('\n'), inLang = false, pos = null, isForm = false, defs = [];
    var langRe = new RegExp('^==\\s*\\{\\{langue\\|' + lang + '\\}\\}\\s*==\\s*$');
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      if (/^==[^=]/.test(L)) { if (inLang && defs.length) break; inLang = langRe.test(L); pos = null; continue; }
      if (!inLang) continue;
      var h = L.match(/^===\s*\{\{S\|([^|}]+)(?:\|[^}]*)?\}\}/);
      if (h) {
        var t = h[1].toLowerCase();
        if (/étymologie|prononciation|traductions|synonymes|antonymes|dérivés|apparentés|références|anagrammes|voir|hyperonymes|hyponymes|vocabulaire|homophones|paronymes|variantes|composés|holonymes|méronymes|notes|proverbes|phrases|quasi|abréviations|attestations|gentilés|hist|transcriptions|dérivés autres|faux-amis|troponymes/.test(t)) { pos = null; continue; }
        pos = t; isForm = /flexion/.test(L); continue;
      }
      if (/^===/.test(L)) { pos = null; continue; }
      if (pos && /^#\*/.test(L) && defs.length && !defs[defs.length - 1].example) {
        var ex = cleanWiki(L.replace(/^#\*\s*/, ''));
        if (ex.length > 8) defs[defs.length - 1].example = ex.length > 180 ? ex.slice(0, 177) + '…' : ex;
        continue;
      }
      if (pos && /^#(?![*:#])/.test(L)) {
        if (defs.length >= 4) break;
        var raw = L.replace(/^#\s*/, ''), txt = cleanWiki(raw);
        var form = isForm || /^(première|deuxième|troisième|pluriel|féminin|masculin|participe|forme)\b.*\bd[e’']/i.test(txt);
        if (txt.length > 1) defs.push({ pos: pos, text: txt, form: form, lemma: form ? firstLinkTarget(raw) : null });
      }
    }
    return defs;
  }
  /* ---------- Wikcionario (espagnol) ---------- */
  function parseEs(text, lang) {
    var lines = text.split('\n'), inLang = false, defs = [];
    var langRe = new RegExp('^==\\s*\\{\\{lengua\\|' + lang + '\\}\\}\\s*==');
    for (var i = 0; i < lines.length; i++) {
      var L = lines[i];
      if (/^==[^=]/.test(L)) { if (inLang && defs.length) break; inLang = langRe.test(L); continue; }
      if (!inLang) continue;
      var m = L.match(/^;\s*\d+[^:]*:\s*(.+)$/);
      if (m) { var txt = cleanWiki(m[1]); if (txt.length > 1) defs.push({ pos: '', text: txt, form: /forma flexiva|\{\{f\.|\{\{inflect/.test(L), lemma: null }); }
      else if (/^\{\{(f\.|forma|inflect)/.test(L)) { var t2 = cleanWiki(L); if (t2) defs.push({ pos: '', text: t2, form: true, lemma: firstLinkTarget(L) }); }
      if (defs.length >= 4) break;
    }
    return defs;
  }
  /* ---------- Wiktionary (anglais, structuré par langue) ---------- */
  function stripHtml(s) { var d = document.createElement('div'); d.innerHTML = s; return (d.textContent || '').replace(/\s+/g, ' ').trim(); }
  function restEn(title, lang, ms) {
    return getJSON('https://en.wiktionary.org/api/rest_v1/page/definition/' + encodeURIComponent(title) + '?redirect=true', ms).then(function (j) {
      if (!j || !j[lang]) return null;
      var defs = [];
      j[lang].forEach(function (p) {
        (p.definitions || []).forEach(function (d) {
          if (defs.length >= 4 || !d.definition) return;
          var html = d.definition, txt = stripHtml(html);
          if (!txt) return;
          var form = /form-of|inflection-of|plural of|singular of|past tense|participle of|comparative of|superlative of|present of/i.test(html + ' ' + txt);
          var lm = form ? (html.match(/<a[^>]*>([^<]+)<\/a>/) || [])[1] : null;
          var ex = (d.examples && d.examples[0]) ? stripHtml(d.examples[0]) : '';
          defs.push({ pos: (p.partOfSpeech || '').toLowerCase(), text: txt, form: form, lemma: lm || null, example: ex ? (ex.length > 180 ? ex.slice(0, 177) + '…' : ex) : undefined });
        });
      });
      return defs.length ? defs : null;
    });
  }

  var EDITION = { fr: { host: 'fr.wiktionary.org', parse: parseFr, name: 'Wiktionnaire' },
                  es: { host: 'es.wiktionary.org', parse: parseEs, name: 'Wikcionario' } };

  function lookupTitle(title, lang, ui, ms) {
    var ed = EDITION[ui];
    var first = ed
      ? wikitext(ed.host, title, ms).then(function (p) {
          if (!p) return null;
          var d = ed.parse(p.text, lang);
          return d.length ? { defs: d, source: ed.name, url: 'https://' + ed.host + '/wiki/' + encodeURIComponent(p.title), title: p.title } : null;
        })
      : Promise.resolve(null);
    return first.then(function (r) {
      if (r) return r;
      return restEn(title, lang, ms).then(function (d) {
        return d ? { defs: d, source: 'Wiktionary', url: 'https://en.wiktionary.org/wiki/' + encodeURIComponent(title), title: title } : null;
      });
    });
  }

  /* ---------- Définitions hors ligne (paquets du site, gardés sur l'appareil) ---------- */
  var OFFLINE = { fr: 1, en: 1, es: 1, tr: 1 };
  var BASE = 'https://airfilmstudio-collab.github.io/mondomo/defs/';
  var SRCNAME = { 'fr.wiktionary.org': 'Wiktionnaire', 'en.wiktionary.org': 'Wiktionary', 'es.wiktionary.org': 'Wikcionario',
                  'tr.wiktionary.org': 'Vikisözlük' };
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res) {
      try {
        var r = indexedDB.open('mondomo-defs', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('p'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
    return dbp;
  }
  function idbGet(k) {
    return db().then(function (d) {
      if (!d) return null;
      return new Promise(function (res) {
        try { var q = d.transaction('p').objectStore('p').get(k); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; }
        catch (e) { res(null); }
      });
    });
  }
  function idbPut(k, v) {
    return db().then(function (d) {
      if (!d) return;
      try { d.transaction('p', 'readwrite').objectStore('p').put(v, k); } catch (e) {}
    });
  }
  var mem = {}, pending = {};
  function pack(lang, name) {           // name : 'meta' ou nom de paquet
    var k = lang + '/' + name;
    if (mem[k]) return Promise.resolve(mem[k]);
    if (pending[k]) return pending[k];
    pending[k] = idbGet(k).then(function (v) {
      if (v) return v;
      return fetch(BASE + lang + '/' + name + '.json').then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (j) { idbPut(k, j); return j; });
    }).then(function (j) { mem[k] = j; delete pending[k]; return j; },
            function (e) { delete pending[k]; throw e; });
    return pending[k];
  }
  function shardName(meta, W) {
    var ch = Array.from(W), two = ch.slice(0, 2).join(''), key = meta.shards.indexOf(two) >= 0 ? two : ch[0];
    if (meta.shards.indexOf(key) < 0) return null;
    return hexName(key);
  }
  var FORMOF = { fr: 'Forme du mot « ~ ».', en: 'Form of the word “~”.', es: 'Forma de la palabra «~».' };
  function entriesOf(T, key, max) {
    var out = [];
    (T[key] || []).forEach(function (e) {
      e[1].forEach(function (g, i) { if (out.length < max) out.push({ pos: e[0], text: g, example: (i === 0 && e[2]) ? e[2] : undefined }); });
    });
    return out;
  }
  function hostOf(meta, key) { return meta.src[key.charAt(0)] || 'fr.wiktionary.org'; }
  function nodef(lang, W) {
    var n = (window.MONDOMO_NODEF || {})[lang];
    if (!n) return false;
    if (!n._set) { n._set = {}; n.forEach(function (w) { n._set[w] = 1; }); }
    return !!n._set[W];
  }
  function lookupOffline(W, lang, ui) {
    return pack(lang, 'meta').then(function (meta) {
      var name = shardName(meta, W);
      if (!name) return { word: W, status: nodef(lang, W) ? 'nodef' : 'none', spelling: plainLower(W, lang) };
      return pack(lang, name).then(function (sh) {
        var rec = sh.W[W];
        if (!rec) return { word: W, status: nodef(lang, W) ? 'nodef' : 'none', spelling: plainLower(W, lang) };
        var sp = rec[0] || plainLower(W, lang), ownKey = rec[1], lks = rec[2] || [], tpl = rec[3];
        var defs = ownKey ? entriesOf(sh.T, ownKey, 4) : [];
        var lemmas = lks.map(function (k) { return { word: k.slice(2), defs: entriesOf(sh.T, k, 3) }; }).filter(function (l) { return l.defs.length; });
        if (!defs.length && lemmas.length) {
          var t = tpl >= 0 ? meta.TPL[tpl] : (FORMOF[ui] || FORMOF.fr);
          defs = [{ pos: '', text: t.replace('~', lemmas[0].word) }];
        }
        if (!defs.length) return { word: W, status: nodef(lang, W) ? 'nodef' : 'none', spelling: sp };
        var host = hostOf(meta, ownKey || lks[0] || 'f');
        var title = ownKey ? sp : (lemmas[0] ? lemmas[0].word : sp);
        var res = { word: W, status: 'ok', spelling: sp, defs: defs, lemmas: lemmas, source: SRCNAME[host] || 'Wiktionary',
                    url: 'https://' + host + '/wiki/' + encodeURIComponent(title), offline: true };
        if (lemmas.length) res.lemma = { word: lemmas[0].word, text: lemmas[0].defs[0].text };
        return res;
      });
    }).catch(function () { return { word: W, status: 'offline', spelling: plainLower(W, lang) }; });
  }
  // télécharge tous les paquets d'une langue (jeu sans Internet)
  function hexName(k) { return Array.from(k).map(function (c) { return ('000' + c.codePointAt(0).toString(16)).slice(-4); }).join('-'); }
  function downloadAll(lang, onProgress) {
    return pack(lang, 'meta').then(function (meta) {
      var names = meta.shards.map(hexName), done = 0;
      function one(i) {
        if (i >= names.length) return true;
        return pack(lang, names[i]).then(function () { delete mem[lang + '/' + names[i]]; done++; if (onProgress) onProgress(done, names.length); return one(i + 1); });
      }
      return one(0);
    });
  }
  /* ---------- Liens vers les dictionnaires en ligne ---------- */
  var REF = {
    fr: ['CNRTL', 'https://www.cnrtl.fr/definition/{w}'],
    en: ['Merriam-Webster', 'https://www.merriam-webster.com/dictionary/{w}'],
    es: ['RAE', 'https://dle.rae.es/{w}'],
    pt: ['Priberam', 'https://dicionario.priberam.org/{w}'],
    it: ['Treccani', 'https://www.treccani.it/vocabolario/ricerca/{w}/'],
    de: ['Duden', 'https://www.duden.de/suchen/dudenonline/{w}'],
    nl: ['Woordenlijst', 'https://woordenlijst.org/zoeken/?q={w}'],
    pl: ['SJP PWN', 'https://sjp.pwn.pl/szukaj/{w}.html'],
    da: ['Den Danske Ordbog', 'https://ordnet.dk/ddo/ordbog?query={w}'],
    sv: ['Svenska.se', 'https://svenska.se/tre/?sok={w}'],
    tr: ['TDK', 'https://sozluk.gov.tr/'],
    id: ['KBBI', 'https://kbbi.kemdikbud.go.id/entri/{w}']
  };
  function refLinks(lang, spelling, ui) {
    var host = (ui === 'fr' ? 'fr' : ui === 'es' ? 'es' : 'en') + '.wiktionary.org';
    var out = [{ name: SRCNAME[host] || 'Wiktionary', url: 'https://' + host + '/wiki/' + encodeURIComponent(spelling) }];
    var r = REF[lang];
    if (r) out.push({ name: r[0], url: r[1].replace('{w}', encodeURIComponent(spelling)) });
    return out;
  }

  /* lookup(MOT, langue du dictionnaire, langue de l'interface) -> Promise de
     { word, status: 'ok' | 'none' | 'offline', spelling, defs:[{pos,text}], lemma:{word,text}, source, url } */
  function lookup(W, lang, ui, opts) {
    opts = opts || {};
    if (OFFLINE[lang]) return lookupOffline(W, lang, ui);
    var key = lang + ':' + ui + ':' + W;
    if (cache[key]) return Promise.resolve(cache[key]);
    var ms = opts.timeout || 4500;
    return spellings(W, lang).then(function (list) {
      var i = 0, offline = false;
      function next() {
        if (i >= list.length) return null;
        var t = list[i++];
        return lookupTitle(t, lang, ui, ms).then(function (r) { return r || next(); }, function () { offline = true; return next(); });
      }
      return next().then(function (r) {
        if (!r) {
          var res0 = { word: W, status: offline ? 'offline' : 'none', spelling: list[0] || W.toLowerCase() };
          if (!offline) { cache[key] = res0; saveCache(); }
          return res0;
        }
        var res = { word: W, status: 'ok', spelling: r.title, source: r.source, url: r.url,
          defs: r.defs.map(function (d) { return { pos: d.pos, text: d.text, example: d.example, lemma: d.form ? d.lemma : null }; }) };
        // mots de base à expliquer (tâte -> tâter), deux au plus
        var lemmas = [];
        r.defs.forEach(function (d) { if (d.form && d.lemma && d.lemma.toLowerCase() !== String(r.title).toLowerCase() && lemmas.indexOf(d.lemma) < 0) lemmas.push(d.lemma); });
        lemmas = lemmas.slice(0, 2);
        if (!lemmas.length) { cache[key] = res; saveCache(); return res; }
        return Promise.all(lemmas.map(function (lm) {
          return lookupTitle(lm, lang, ui, ms).then(function (l) {
            if (!l) return null;
            var real = l.defs.filter(function (d) { return !d.form; }).slice(0, 2);
            return real.length ? { word: l.title, defs: real.map(function (d) { return { pos: d.pos, text: d.text, example: d.example }; }) } : null;
          }, function () { return null; });
        })).then(function (ls) {
          res.lemmas = ls.filter(Boolean);
          if (res.lemmas.length && res.defs[0].lemma) res.lemma = { word: res.lemmas[0].word, text: res.lemmas[0].defs[0].text };
          cache[key] = res; saveCache(); return res;
        });
      });
    });
  }
  function cached(W, lang, ui) { return cache[lang + ':' + ui + ':' + W] || null; }

  window.MondomoDefs = { lookup: lookup, cached: cached, offlineLangs: OFFLINE, downloadAll: downloadAll, isNodef: nodef, refLinks: refLinks, spellings: spellings, _cleanWiki: cleanWiki, _parseFr: parseFr, _parseEs: parseEs };
})();
