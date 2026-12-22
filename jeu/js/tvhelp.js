/* Mondomo : aide « Afficher le plateau sur la télé » (Fire TV, Google Cast, AirPlay, navigateur, câble).
   Utilisée dans l'appli (fenêtre du Salon) et par la page aide-tele.html. Aucun service payant. */
(function () {
  var TV = 'airfilmstudio-collab.github.io/mondomo/tv';
  var HELP = 'https://airfilmstudio-collab.github.io/mondomo/aide';

  var C = {
    fr: {
      title: 'Afficher Mondomo sur la télé',
      intro: 'Le plateau s’affiche en grand sur la télé, et chacun pose ses lettres depuis son téléphone. Il suffit qu’un appareil montre la page télé de Mondomo sur l’écran. Choisissez votre cas :',
      addr: 'Adresse de la page télé :', copy: 'Copier l’adresse', copied: 'Adresse copiée', send: 'Envoyer', share: 'Partager cette aide',
      then: 'Ensuite : un code de 4 lettres et un QR code s’affichent sur la télé. Sur chaque téléphone : Mondomo → Salon (télé) → tapez le code, ou scannez le QR code avec l’appareil photo.',
      sections: [
        { ic: '🔥', t: 'Fire TV (Amazon)', s: [
          'Avec la télécommande, allez dans Rechercher (ou dites « Alexa, cherche Mondomo »).',
          'Installez l’appli gratuite Mondomo depuis l’Appstore Amazon, puis ouvrez-la : la télé affiche directement le code du salon.',
          'Sans l’appli : ouvrez le navigateur Silk de la Fire TV et tapez l’adresse de la page télé.'] },
        { ic: '📡', t: 'Google Cast / Chromecast (et télés « Chromecast intégré » : Sony, Philips, TCL, Xiaomi, Hisense…)', s: [
          'L’ordinateur et la télé doivent être sur le même Wi-Fi.',
          'Sur un ordinateur, ouvrez Google Chrome et l’adresse de la page télé.',
          'Menu ⋮ en haut à droite → Caster, enregistrer et partager → Caster… → choisissez votre télé. Si on vous demande la source, prenez « Caster l’onglet ».',
          'Depuis un téléphone ou une tablette Android en plus : ouvrez la page télé dans Chrome, puis Paramètres rapides → Caster l’écran (« Smart View » sur Samsung). Gardez cet appareil pour l’affichage seulement : chacun joue depuis un autre téléphone.'] },
        { ic: '🍎', t: 'Apple TV et télés compatibles AirPlay (Samsung, LG, Sony récents)', s: [
          'Le Mac (ou l’iPad) et la télé doivent être sur le même Wi-Fi.',
          'Ouvrez Safari et l’adresse de la page télé, puis passez en plein écran.',
          'Centre de contrôle → Recopie de l’écran → choisissez la télé.',
          'Avec un iPad ou un iPhone en plus, faites pareil et gardez-le pour l’affichage : les joueurs utilisent leurs propres téléphones.'] },
        { ic: '🌐', t: 'Télé connectée avec un navigateur (Samsung, LG, Panasonic…)', s: [
          'Ouvrez le navigateur Internet de la télé (« Internet » chez Samsung, « Navigateur web » chez LG).',
          'Tapez l’adresse de la page télé avec la télécommande, et ajoutez-la aux favoris pour la prochaine fois.'] },
        { ic: '🔌', t: 'Avec un câble HDMI', s: [
          'Branchez un ordinateur portable sur la télé avec un câble HDMI et choisissez la bonne entrée HDMI sur la télé.',
          'Ouvrez l’adresse de la page télé et passez en plein écran (touche F11 sur PC, Ctrl + Cmd + F sur Mac).'] }
      ],
      tipsT: 'En cas de souci',
      tips: [
        'Tout le monde a besoin d’Internet (Wi-Fi ou 4G/5G). Seule la diffusion Cast ou AirPlay demande le même Wi-Fi que la télé.',
        '« Aucun salon avec ce code » : vérifiez les 4 lettres affichées sur la télé. Si la télé a été rechargée, le code a changé.',
        'Le QR code ne réagit pas : tapez simplement le code dans l’appli.',
        'L’écran se met en veille pendant la diffusion : désactivez la mise en veille de l’ordinateur ou de la tablette le temps de la partie (l’appli Fire TV garde l’écran allumé toute seule).',
        'Pas assez de téléphones ? Deux personnes peuvent partager un téléphone (« Léa, Hugo ») ou jouer en équipe (« Didier & Léa »).',
        'Pas de télé ? « Créer un salon sans télé » : chacun voit le plateau sur son propre téléphone.'
      ],
      more: 'Aide en ligne :'
    },
    en: {
      title: 'Show Mondomo on your TV',
      intro: 'The board is shown big on the TV, and everyone places their letters from their own phone. You just need one device showing Mondomo’s TV page on the screen. Pick your setup:',
      addr: 'TV page address:', copy: 'Copy address', copied: 'Address copied', send: 'Send', share: 'Share this help',
      then: 'Then a 4-letter code and a QR code appear on the TV. On each phone: Mondomo → Living room (TV) → type the code, or scan the QR code with the camera.',
      sections: [
        { ic: '🔥', t: 'Fire TV (Amazon)', s: [
          'With the remote, go to Search (or say “Alexa, find Mondomo”).',
          'Install the free Mondomo app from the Amazon Appstore and open it: the TV shows the room code straight away.',
          'Without the app: open the Silk browser on the Fire TV and type the TV page address.'] },
        { ic: '📡', t: 'Google Cast / Chromecast (and “Chromecast built-in” TVs: Sony, Philips, TCL, Xiaomi, Hisense…)', s: [
          'The computer and the TV must be on the same Wi-Fi.',
          'On a computer, open Google Chrome and the TV page address.',
          'Menu ⋮ at the top right → Cast, save and share → Cast… → choose your TV. If asked for a source, pick “Cast tab”.',
          'From a spare Android phone or tablet: open the TV page in Chrome, then Quick settings → Screen cast (“Smart View” on Samsung). Keep that device for the display only: everyone plays from another phone.'] },
        { ic: '🍎', t: 'Apple TV and AirPlay TVs (recent Samsung, LG, Sony)', s: [
          'The Mac (or iPad) and the TV must be on the same Wi-Fi.',
          'Open Safari and the TV page address, then go full screen.',
          'Control Center → Screen Mirroring → choose the TV.',
          'With a spare iPad or iPhone, do the same and keep it for the display: players use their own phones.'] },
        { ic: '🌐', t: 'Smart TV with a web browser (Samsung, LG, Panasonic…)', s: [
          'Open the TV’s web browser (“Internet” on Samsung, “Web Browser” on LG).',
          'Type the TV page address with the remote, and bookmark it for next time.'] },
        { ic: '🔌', t: 'With an HDMI cable', s: [
          'Plug a laptop into the TV with an HDMI cable and choose the right HDMI input on the TV.',
          'Open the TV page address and go full screen (F11 on a PC, Ctrl + Cmd + F on a Mac).'] }
      ],
      tipsT: 'Troubleshooting',
      tips: [
        'Everyone needs Internet (Wi-Fi or mobile data). Only Cast or AirPlay needs the same Wi-Fi as the TV.',
        '“No room with this code”: check the 4 letters shown on the TV. If the TV page was reloaded, the code changed.',
        'The QR code does not work: just type the code in the app.',
        'The screen goes to sleep while casting: turn off sleep on the computer or tablet for the game (the Fire TV app keeps the screen on by itself).',
        'Not enough phones? Two people can share one (“Lea, Hugo”) or play as a team (“Didier & Lea”).',
        'No TV? “Create a room without a TV”: everyone sees the board on their own phone.'
      ],
      more: 'Online help:'
    },
    es: {
      title: 'Ver Mondomo en la tele',
      intro: 'El tablero se ve en grande en la tele y cada uno coloca sus letras desde su móvil. Solo hace falta que un aparato muestre la página tele de Mondomo en la pantalla. Elige tu caso:',
      addr: 'Dirección de la página tele:', copy: 'Copiar la dirección', copied: 'Dirección copiada', send: 'Enviar', share: 'Compartir esta ayuda',
      then: 'Después aparecen en la tele un código de 4 letras y un código QR. En cada móvil: Mondomo → Salón (tele) → escribe el código o escanea el QR con la cámara.',
      sections: [
        { ic: '🔥', t: 'Fire TV (Amazon)', s: [
          'Con el mando, ve a Buscar (o di «Alexa, busca Mondomo»).',
          'Instala la app gratuita Mondomo desde la Appstore de Amazon y ábrela: la tele muestra directamente el código del salón.',
          'Sin la app: abre el navegador Silk de la Fire TV y escribe la dirección de la página tele.'] },
        { ic: '📡', t: 'Google Cast / Chromecast (y teles con «Chromecast integrado»: Sony, Philips, TCL, Xiaomi, Hisense…)', s: [
          'El ordenador y la tele deben estar en la misma wifi.',
          'En un ordenador, abre Google Chrome y la dirección de la página tele.',
          'Menú ⋮ arriba a la derecha → Enviar, guardar y compartir → Enviar… → elige tu tele. Si pide la fuente, elige «Enviar pestaña».',
          'Desde un móvil o tablet Android de sobra: abre la página tele en Chrome y luego Ajustes rápidos → Enviar pantalla («Smart View» en Samsung). Deja ese aparato solo para la pantalla: cada uno juega desde otro móvil.'] },
        { ic: '🍎', t: 'Apple TV y teles compatibles con AirPlay (Samsung, LG, Sony recientes)', s: [
          'El Mac (o el iPad) y la tele deben estar en la misma wifi.',
          'Abre Safari y la dirección de la página tele, y pon la pantalla completa.',
          'Centro de control → Duplicar pantalla → elige la tele.',
          'Con un iPad o iPhone de sobra, haz lo mismo y déjalo para la pantalla: los jugadores usan sus propios móviles.'] },
        { ic: '🌐', t: 'Smart TV con navegador (Samsung, LG, Panasonic…)', s: [
          'Abre el navegador de la tele («Internet» en Samsung, «Navegador web» en LG).',
          'Escribe la dirección de la página tele con el mando y guárdala en favoritos para la próxima vez.'] },
        { ic: '🔌', t: 'Con un cable HDMI', s: [
          'Conecta un portátil a la tele con un cable HDMI y elige la entrada HDMI correcta en la tele.',
          'Abre la dirección de la página tele y pon la pantalla completa (F11 en PC, Ctrl + Cmd + F en Mac).'] }
      ],
      tipsT: 'Si algo falla',
      tips: [
        'Todos necesitan Internet (wifi o datos móviles). Solo Cast o AirPlay necesitan la misma wifi que la tele.',
        '«No hay ningún salón con este código»: revisa las 4 letras de la tele. Si se recargó la página tele, el código cambió.',
        'El código QR no funciona: escribe el código en la app.',
        'La pantalla se apaga durante la emisión: desactiva el reposo del ordenador o la tablet durante la partida (la app de Fire TV mantiene la pantalla encendida sola).',
        '¿Faltan móviles? Dos personas pueden compartir uno («Lea, Hugo») o jugar en equipo («Didier & Lea»).',
        '¿Sin tele? «Crear un salón sin tele»: cada uno ve el tablero en su propio móvil.'
      ],
      more: 'Ayuda en línea:'
    }
  };

  var CSS = '.tvh h3{margin:.2em 0 .4em}.tvh p{margin:.5em 0;line-height:1.45}' +
    '.tvh-addr{display:flex;gap:8px;align-items:center;flex-wrap:wrap;background:rgba(25,194,176,.12);border:1px solid rgba(25,194,176,.45);border-radius:12px;padding:10px 12px;margin:10px 0}' +
    '.tvh-addr b{font-family:ui-monospace,Menlo,monospace;word-break:break-all;color:var(--accent,#19c2b0);font-size:1.02em;-webkit-user-select:text;user-select:text;cursor:text}' +
    '.tvh-addr .tvh-btns{display:flex;gap:8px;margin-left:auto;flex-wrap:wrap}' +
    
    '.tvh details{background:var(--panel2,#1e3350);border-radius:12px;margin:8px 0;padding:2px 12px}' +
    '.tvh summary{cursor:pointer;padding:10px 0;font-weight:600;list-style:none;display:flex;gap:10px;align-items:flex-start}' +
    '.tvh summary::-webkit-details-marker{display:none}.tvh summary:after{content:"›";margin-left:auto;transition:transform .2s;opacity:.7}' +
    '.tvh details[open] summary:after{transform:rotate(90deg)}' +
    '.tvh ol,.tvh ul{margin:0 0 10px;padding-left:1.3em;line-height:1.45}.tvh li{margin:4px 0}' +
    '.tvh .tvh-then{color:var(--muted,#9fb2cc);font-size:.93em}.tvh .tvh-more{color:var(--muted,#9fb2cc);font-size:.85em;word-break:break-all}';

  function lang(l) { return C[l] ? l : 'en'; }
  function mk(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function copyText(t, done) {
    function fb() { try { var a = mk('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); done(); } catch (e) {} }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, fb); else fb();
  }

  function css() { if (!document.getElementById('tvh-css')) { var st = mk('style'); st.id = 'tvh-css'; st.textContent = CSS; document.head.appendChild(st); } }
  function selectAll(node) { try { var r = document.createRange(); r.selectNodeContents(node); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); } catch (e) {} }
  /* Encadré avec l'adresse de la page télé : sélectionnable, bouton Copier, bouton Partager (envoyer l'adresse à la télé ou à soi-même). */
  function addrBox(l, opts) {
    opts = opts || {}; css();
    var T = C[lang(l)], full = 'https://' + TV;
    var a = mk('div', 'tvh-addr'); a.appendChild(mk('span', '', T.addr));
    var b = mk('b', '', TV); b.onclick = function () { selectAll(b); }; a.appendChild(b);
    var btns = mk('div', 'tvh-btns');
    var cp = mk('button', 'ghost', '📋 ' + T.copy);
    cp.onclick = function () { selectAll(b); copyText(full, function () { cp.textContent = '✓ ' + T.copied; if (opts.notify) opts.notify(T.copied); setTimeout(function () { cp.textContent = '📋 ' + T.copy; }, 2500); }); };
    btns.appendChild(cp);
    if (navigator.share) {
      var sh = mk('button', 'ghost', '↗ ' + T.send);
      sh.onclick = function () { navigator.share({ title: 'Mondomo', text: T.title, url: full }).catch(function () {}); };
      btns.appendChild(sh);
    }
    a.appendChild(btns);
    return a;
  }

  /* render(container, uiLang, {open: index de la section ouverte, notify: fonction(message)}) */
  function render(box, l, opts) {
    opts = opts || {};
    css();
    var T = C[lang(l)];
    var root = mk('div', 'tvh');
    if (!opts.noTitle) root.appendChild(mk('h3', '', T.title));
    root.appendChild(mk('p', '', T.intro));
    root.appendChild(addrBox(l, opts));
    T.sections.forEach(function (sec, i) {
      var d = mk('details'); if (opts.open === i) d.open = true;
      var sm = mk('summary'); sm.appendChild(mk('span', '', sec.ic)); sm.appendChild(mk('span', '', sec.t)); d.appendChild(sm);
      var ol = mk('ol'); sec.s.forEach(function (x) { ol.appendChild(mk('li', '', x)); }); d.appendChild(ol);
      d.addEventListener('toggle', function () { if (d.open) root.querySelectorAll('details').forEach(function (o) { if (o !== d) o.open = false; }); });
      root.appendChild(d);
    });
    root.appendChild(mk('p', 'tvh-then', T.then));
    var tp = mk('details'); var ts = mk('summary'); ts.appendChild(mk('span', '', '🛟')); ts.appendChild(mk('span', '', T.tipsT)); tp.appendChild(ts);
    var ul = mk('ul'); T.tips.forEach(function (x) { ul.appendChild(mk('li', '', x)); }); tp.appendChild(ul); root.appendChild(tp);
    if (!opts.noShare) {
      var sh = mk('button', 'ghost wide', '↗ ' + T.share);
      sh.onclick = function () {
        if (navigator.share) navigator.share({ title: T.title, url: HELP }).catch(function () {});
        else copyText(HELP, function () { sh.textContent = '✓ ' + T.copied; if (opts.notify) opts.notify(T.copied); });
      };
      root.appendChild(sh);
      root.appendChild(mk('p', 'tvh-more', T.more + ' ' + HELP.replace('https://', '')));
    }
    box.appendChild(root);
    return root;
  }

  window.MondomoTvHelp = { render: render, addrBox: addrBox, texts: C, TV: TV, HELP: HELP, lang: lang };
})();
