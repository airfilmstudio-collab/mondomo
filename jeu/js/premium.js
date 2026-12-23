/* Mondomo Premium : achat unique qui débloque les niveaux 4 à 8 de l'ordinateur.
   iPhone / iPad / Mac, Android (Google Play) et Amazon (Fire TV, tablettes Fire) : RevenueCat.
   Windows (Microsoft Store) : Digital Goods API du Store.
   Navigateur web : pas d'achat, on renvoie vers les boutiques. */
(function () {
  'use strict';
  var CFG = {
    rc: { ios: 'appl_JsYpWDFJlTVvlBDnDrFxZzDDbiU', android: 'goog_IPOKeDPPTiOlDCDBthbuQRZrGeb', amazon: 'amzn_MRnbgEOypAfFrKnzkfoLuNuOUoN' },
    entitlement: 'mondomo_pro',
    msItem: '9P4MCG8SD7DX', // identifiant du module complémentaire (Microsoft Store)
    fallbackPrice: '4,99 €',
    stores: 'https://airfilmstudio-collab.github.io/mondomo/',
    privacy: 'https://airfilmstudio-collab.github.io/mondomo/confidentialite.html',
    eula: 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'
  };
  var KEY = 'mondomo.premium';
  var TX = {
    fr: { title: 'Mondomo Premium', sub: 'Un seul achat, pour toujours.', perks: ['Les 8 niveaux de l’ordinateur, jusqu’au Grand maître', 'Toutes les nouveautés Premium à venir'],
      fam: 'Formule Famille, jusqu’à 6 personnes, pour {p}', famNote: 'Partagée avec votre groupe Partage familial Apple.',
      free: 'Restent gratuits pour tous : tous les modes de jeu, les 12 langues, les définitions, le Salon télé et l’ordinateur niveaux 1 à 3.',
      buy: 'Débloquer pour {p}', once: 'Paiement unique, sans abonnement.', restore: 'Restaurer mes achats', close: 'Plus tard',
      thanks: 'Merci ! Mondomo Premium est débloqué.', cancel: 'Achat annulé.', fail: 'L’achat n’a pas abouti. Aucun montant n’a été débité.',
      none: 'Aucun achat Premium trouvé sur ce compte.', found: 'Mondomo Premium retrouvé.', offline: 'La boutique ne répond pas pour le moment. Réessayez dans un instant.',
      web: 'L’achat se fait dans l’appli Mondomo (App Store, Google Play, Amazon ou Microsoft Store). La version web reste en niveaux 1 à 3.',
      webBtn: 'Où trouver l’appli', active: 'Mondomo Premium actif', locked: 'Niveau réservé à Mondomo Premium', terms: 'Conditions', privacy: 'Confidentialité', settings: 'Mondomo Premium' },
    en: { title: 'Mondomo Premium', sub: 'One purchase, forever.', perks: ['All 8 computer levels, up to Grand master', 'All future Premium features'],
      fam: 'Family plan, up to 6 people, for {p}', famNote: 'Shared with your Apple Family Sharing group.',
      free: 'Still free for everyone: all game modes, the 12 languages, definitions, TV Living-room mode and computer levels 1 to 3.',
      buy: 'Unlock for {p}', once: 'One-time payment, no subscription.', restore: 'Restore purchases', close: 'Later',
      thanks: 'Thank you! Mondomo Premium is unlocked.', cancel: 'Purchase cancelled.', fail: 'The purchase did not go through. You have not been charged.',
      none: 'No Premium purchase found on this account.', found: 'Mondomo Premium restored.', offline: 'The store is not responding right now. Please try again in a moment.',
      web: 'Purchases are made in the Mondomo app (App Store, Google Play, Amazon or Microsoft Store). The web version stays at levels 1 to 3.',
      webBtn: 'Where to get the app', active: 'Mondomo Premium active', locked: 'Level reserved for Mondomo Premium', terms: 'Terms', privacy: 'Privacy', settings: 'Mondomo Premium' },
    es: { title: 'Mondomo Premium', sub: 'Una sola compra, para siempre.', perks: ['Los 8 niveles del ordenador, hasta Gran maestro', 'Todas las novedades Premium futuras'],
      fam: 'Plan Familia, hasta 6 personas, por {p}', famNote: 'Compartido con tu grupo En familia de Apple.',
      free: 'Siguen gratis para todos: todos los modos, los 12 idiomas, las definiciones, el Salón tele y el ordenador niveles 1 a 3.',
      buy: 'Desbloquear por {p}', once: 'Pago único, sin suscripción.', restore: 'Restaurar compras', close: 'Más tarde',
      thanks: '¡Gracias! Mondomo Premium está desbloqueado.', cancel: 'Compra cancelada.', fail: 'La compra no se ha completado. No se ha cobrado nada.',
      none: 'No se ha encontrado ninguna compra Premium en esta cuenta.', found: 'Mondomo Premium recuperado.', offline: 'La tienda no responde ahora mismo. Inténtalo de nuevo en un momento.',
      web: 'La compra se hace en la app Mondomo (App Store, Google Play, Amazon o Microsoft Store). La versión web se queda en los niveles 1 a 3.',
      webBtn: 'Dónde conseguir la app', active: 'Mondomo Premium activo', locked: 'Nivel reservado a Mondomo Premium', terms: 'Condiciones', privacy: 'Privacidad', settings: 'Mondomo Premium' }
  };

  var state = { owned: false, pkg: null, price: null, famPkg: null, famPrice: null, ms: null, msPrice: null, busy: false };
  try { state.owned = localStorage.getItem(KEY) === '1'; } catch (e) {}
  var listeners = [];
  function lang() { var l = (window.MondomoPremiumLang && window.MondomoPremiumLang()) || 'fr'; return TX[l] ? l : 'en'; }
  function t(k) { return TX[lang()][k]; }
  function native() { return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()); }
  function platform() {
    if (!native()) return 'web';
    var p = window.Capacitor.getPlatform();
    if (p === 'android' && /\b(AFT[A-Z0-9]*|KF[A-Z]{2,})\b|Amazon|Silk/.test(navigator.userAgent)) return 'amazon';
    return p;
  }
  function RC() { return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Purchases; }
  function setOwned(v) {
    v = !!v;
    var changed = v !== state.owned;
    state.owned = v;
    try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) {}
    if (changed) listeners.forEach(function (f) { try { f(v); } catch (e) {} });
  }
  function fromInfo(info) {
    var a = info && info.entitlements && info.entitlements.active;
    return !!(a && a[CFG.entitlement]);
  }

  /* ---------- RevenueCat (Apple, Google, Amazon) ---------- */
  async function rcInit() {
    var P = RC(), pf = platform(), key = CFG.rc[pf];
    if (!P || !key || /^RC_/.test(key)) return;
    try {
      var opts = { apiKey: key };
      if (pf === 'amazon') opts.useAmazon = true;
      await P.configure(opts);
      var r = await P.getCustomerInfo();
      setOwned(fromInfo(r && r.customerInfo ? r.customerInfo : r));
      loadOffering();
    } catch (e) {}
  }
  async function loadOffering() {
    var P = RC(); if (!P) return null;
    try {
      var o = await P.getOfferings(), cur = o && o.current;
      if (!cur) return null;
      var pk = (cur.availablePackages || []).filter(function (p) { return p.packageType === 'LIFETIME' || p.identifier === '$rc_lifetime'; })[0] || (cur.availablePackages || [])[0];
      state.pkg = pk || null;
      state.price = pk && pk.product && pk.product.priceString;
      var fp = (cur.availablePackages || []).filter(function (p) { return p.identifier === 'famille'; })[0];
      state.famPkg = (platform() === 'ios' && fp) ? fp : null;
      state.famPrice = fp && fp.product && fp.product.priceString;
      return pk;
    } catch (e) { return null; }
  }

  /* ---------- Microsoft Store (Digital Goods API) ---------- */
  var MS_BILLING = 'https://store.microsoft.com/billing';
  async function msInit() {
    if (native() || !('getDigitalGoodsService' in window) || /^MS_/.test(CFG.msItem)) return;
    try {
      state.ms = await window.getDigitalGoodsService(MS_BILLING);
      var owned = await state.ms.listPurchases();
      setOwned((owned || []).some(function (p) { return p.itemId === CFG.msItem; }));
      var d = await state.ms.getDetails([CFG.msItem]);
      if (d && d[0] && d[0].price) state.msPrice = new Intl.NumberFormat(navigator.language, { style: 'currency', currency: d[0].price.currency }).format(+d[0].price.value);
    } catch (e) { state.ms = null; }
  }
  async function msBuy() {
    var req = new PaymentRequest([{ supportedMethods: MS_BILLING, data: { sku: CFG.msItem } }], { total: { label: 'Mondomo Premium', amount: { currency: 'EUR', value: '0' } } });
    var res = await req.show();
    await res.complete('success');
    var owned = await state.ms.listPurchases();
    return (owned || []).some(function (p) { return p.itemId === CFG.msItem; });
  }

  function canBuy() { return platform() === 'web' ? !!state.ms : !!RC(); }
  function priceLabel() { return state.price || state.msPrice || CFG.fallbackPrice; }

  async function buy(done, fam) {
    if (state.busy) return;
    state.busy = true; render();
    try {
      if (state.ms) {
        if (await msBuy()) { setOwned(true); toast(t('thanks')); close(); }
      } else {
        var P = RC();
        if (!state.pkg) await loadOffering();
        var pkg = fam ? state.famPkg : state.pkg;
        if (!P || !pkg) { toast(t('offline')); }
        else {
          var r = await P.purchasePackage({ aPackage: pkg });
          setOwned(fromInfo(r && r.customerInfo));
          if (state.owned) { toast(t('thanks')); close(); }
        }
      }
    } catch (e) {
      var m = String(e && e.message || ''), c = e && (e.code || e.errorCode);
      if ((e && e.userCancelled) || c === '1' || c === 1 || /cancel|abort/i.test(m) || (e && e.name === 'AbortError')) toast(t('cancel'));
      else toast(t('fail'));
    }
    state.busy = false; render();
    if (done) done(state.owned);
  }
  async function restore() {
    if (state.busy) return;
    state.busy = true; render();
    try {
      if (state.ms) await msInit();
      else { var P = RC(); if (P) { var r = await P.restorePurchases(); setOwned(fromInfo(r && (r.customerInfo || r))); } }
      toast(state.owned ? t('found') : t('none'));
      if (state.owned) close();
    } catch (e) { toast(t('offline')); }
    state.busy = false; render();
  }

  /* ---------- Fenêtre d'achat ---------- */
  var box = null, onDone = null;
  function toast(m) { if (window.MondomoToast) window.MondomoToast(m); }
  function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function close() { if (box) { box.remove(); box = null; } }
  function render() {
    if (!box) return;
    var L = TX[lang()], pf = platform();
    var card = box.querySelector('.pm-card'); card.innerHTML = '';
    var x = mk('button', 'pm-x', '✕'); x.setAttribute('aria-label', L.close); x.onclick = close; card.appendChild(x);
    card.appendChild(mk('div', 'pm-badge', '★'));
    card.appendChild(mk('h3', '', L.title));
    card.appendChild(mk('p', 'pm-sub', L.sub));
    var ul = mk('ul', 'pm-perks'); L.perks.forEach(function (p) { ul.appendChild(mk('li', '', p)); }); card.appendChild(ul);
    if (canBuy()) {
      var b = mk('button', 'primary wide pm-buy', L.buy.replace('{p}', priceLabel())); b.disabled = state.busy; b.onclick = function () { buy(onDone); };
      card.appendChild(b);
      if (state.famPkg) {
        var fb = mk('button', 'wide pm-fam', L.fam.replace('{p}', state.famPrice || '9,99 €')); fb.disabled = state.busy; fb.onclick = function () { buy(onDone, true); };
        card.appendChild(fb); card.appendChild(mk('p', 'pm-small', L.famNote));
      }
      card.appendChild(mk('p', 'pm-small', L.once));
      var r = mk('button', 'ghost wide', L.restore); r.disabled = state.busy; r.onclick = restore; card.appendChild(r);
    } else {
      card.appendChild(mk('p', 'pm-small', L.web));
      var w = mk('a', 'pm-link', L.webBtn); w.href = CFG.stores; w.target = '_blank'; w.rel = 'noopener'; card.appendChild(w);
    }
    card.appendChild(mk('p', 'pm-free', L.free));
    var lg = mk('p', 'pm-legal');
    var a1 = mk('a', '', L.terms); a1.href = pf === 'ios' ? CFG.eula : CFG.stores; a1.target = '_blank'; a1.rel = 'noopener';
    var a2 = mk('a', '', L.privacy); a2.href = CFG.privacy; a2.target = '_blank'; a2.rel = 'noopener';
    lg.appendChild(a1); lg.appendChild(document.createTextNode(' · ')); lg.appendChild(a2); card.appendChild(lg);
    var f = card.querySelector('.pm-buy') || card.querySelector('.pm-link'); if (f && f.focus) setTimeout(function () { try { f.focus(); } catch (e) {} }, 50);
  }
  function open(done) {
    onDone = done || null;
    if (!box) {
      box = mk('div', 'pm-overlay'); box.appendChild(mk('div', 'pm-card'));
      box.addEventListener('click', function (e) { if (e.target === box) close(); });
      document.body.appendChild(box);
    }
    render();
    if (native() && !state.pkg) loadOffering().then(render);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box) close(); });

  var css = '.pm-overlay{position:fixed;inset:0;z-index:200;background:rgba(5,10,20,.72);display:flex;align-items:center;justify-content:center;padding:16px}' +
    '.pm-card{position:relative;width:100%;max-width:420px;max-height:92vh;overflow:auto;background:var(--panel,#16263d);border:1px solid rgba(25,194,176,.45);border-radius:20px;padding:22px 20px 16px;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.5)}' +
    '.pm-x{position:absolute;top:10px;right:12px;background:none;border:0;color:var(--muted,#9fb2cc);font-size:20px;cursor:pointer}' +
    '.pm-badge{width:56px;height:56px;margin:0 auto 6px;border-radius:16px;background:linear-gradient(135deg,#f5c542,#19c2b0);color:#0f1b2d;font-size:30px;line-height:56px;font-weight:800}' +
    '.pm-card h3{margin:4px 0 2px;font-size:1.35em}.pm-sub{margin:0 0 12px;color:var(--muted,#9fb2cc)}' +
    '.pm-perks{text-align:left;margin:0 0 14px;padding:0;list-style:none}.pm-perks li{padding:6px 0 6px 28px;position:relative;line-height:1.35}' +
    '.pm-perks li:before{content:"✓";position:absolute;left:4px;color:var(--accent,#19c2b0);font-weight:800}' +
    '.pm-buy{font-size:1.1em;padding:14px}.pm-small{font-size:.85em;color:var(--muted,#9fb2cc);margin:6px 0 10px}' +
    '.pm-free{font-size:.82em;color:var(--muted,#9fb2cc);margin:12px 0 6px;line-height:1.4}.pm-legal{font-size:.78em;margin:6px 0 0}.pm-legal a,.pm-link{color:var(--accent,#19c2b0)}' +
    '.pm-link{display:inline-block;margin:4px 0 8px;font-weight:700}' +
    '.pm-fam{margin-top:10px;padding:12px;border:1px solid var(--accent,#19c2b0);background:transparent;color:inherit;border-radius:12px;font-weight:700}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  window.MondomoPremium = {
    has: function () { return state.owned; },
    open: open,
    restore: restore,
    onChange: function (f) { listeners.push(f); },
    platform: platform,
    canBuy: canBuy,
    label: function (k) { return t(k); },
    init: function () { rcInit(); msInit(); },
    _set: setOwned
  };
})();
