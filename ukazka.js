// Tržbička na webu: živá ukázka v telefonu, posuvná galerie a odpočet do 1. 1. 2027.
// Nic se nikam neposílá, všechno běží jen v prohlížeči.
(function () {
  'use strict';

  var cislo = new Intl.NumberFormat('cs-CZ');
  function kc(n) { return cislo.format(n).replace(/\s/g, ' ') + ' Kč'; }
  function trzby(n) { return n + (n === 1 ? ' tržba' : n >= 2 && n <= 4 ? ' tržby' : ' tržeb'); }

  // Záhlaví dostane linku, až se stránka posune
  var hlava = document.querySelector('.hlava');
  if (hlava) {
    var linka = function () { hlava.classList.toggle('posunuto', window.scrollY > 8); };
    window.addEventListener('scroll', linka, { passive: true });
    linka();
  }

  // ---------- Tři kroky: aplikace v telefonu běží, jen když je vidět, a svítí krok, který zrovna ukazuje ----------
  var chod = document.getElementById('chod');
  if (chod) {
    var video = chod.querySelector('video'), stop = document.getElementById('chod-stop');
    var kroky = Array.prototype.slice.call(chod.querySelectorAll('.kroky li'));
    var zacatky = kroky.map(function (k) { return parseFloat(k.dataset.od); });
    var chce = !window.matchMedia('(prefers-reduced-motion: reduce)').matches, vidno = false;
    var ted = function () {
      if (!chod.classList.contains('bezi')) return;
      kroky.forEach(function (k, i) {
        k.classList.toggle('ted', video.currentTime >= zacatky[i] && !(video.currentTime >= zacatky[i + 1]));
      });
    };
    var napis = function () {
      stop.classList.toggle('stoji', !chce);
      stop.querySelector('span').textContent = chce ? 'Zastavit ukázku' : 'Pustit ukázku';
    };
    var srovnej = function () {
      if (!chce || !vidno) { video.pause(); return; }
      var p = video.play();
      // Prohlížeč samospuštění nepovolil (třeba úsporný režim): zůstane obrázek a tlačítko Pustit
      if (p) p.catch(function (e) { if (e.name === 'NotAllowedError') { chce = false; napis(); } });
    };
    var pust = function (odkud) {
      chce = true; vidno = true;
      if (odkud !== undefined) {
        if (video.readyState) video.currentTime = odkud;
        else video.addEventListener('loadedmetadata', function () { video.currentTime = odkud; }, { once: true });
      }
      napis(); srovnej();
    };
    var prepni = function () { if (chce) { chce = false; napis(); srovnej(); } else pust(); };
    video.addEventListener('playing', function () { chod.classList.add('bezi'); ted(); });
    video.addEventListener('timeupdate', ted);
    video.addEventListener('seeked', ted);
    video.addEventListener('click', prepni);
    stop.addEventListener('click', prepni);
    stop.hidden = false;
    kroky.forEach(function (k, i) {
      var b = k.querySelector('button');
      b.disabled = false;
      b.addEventListener('click', function () { pust(zacatky[i]); });
    });
    document.querySelectorAll('a[href="#ukazka"]').forEach(function (a) { a.addEventListener('click', function () { pust(0); }); });
    napis();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (z) { vidno = z[z.length - 1].isIntersecting; srovnej(); }, { threshold: 0.4 }).observe(video);
    } else { vidno = true; srovnej(); }
  }

  // ---------- Živá ukázka ----------
  var zivy = document.getElementById('zivy');
  if (zivy) {
    var el = function (id) { return document.getElementById(id); };
    var obrPlatba = el('tf-platba'), obrPrehled = el('tf-prehled'), obrReport = el('tf-report');
    var cisloEl = el('tf-cislo'), castkaEl = el('tf-castka'), stitekEl = el('tf-stitek');
    var napoveda = el('tf-napoveda'), odeslat = el('tf-odeslat'), hodiny = el('tf-hodiny');
    var radkyEl = el('tf-radky'), celkemEl = el('tf-celkem'), pocetEl = el('tf-pocet');

    var castka = '';
    var zpusob = 'hotove';
    var minuta = 14 * 60 + 5;
    var platby = [
      { cas: '08:03', kolik: 350 },
      { cas: '09:12', kolik: 2150, karta: true },
      { cas: '11:40', kolik: 650 }
    ];

    var den = new Intl.DateTimeFormat('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    el('tf-den').textContent = den.charAt(0).toUpperCase() + den.slice(1);

    var cas = function () {
      var h = Math.floor(minuta / 60), m = minuta % 60;
      return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
    };

    var vykresliCastku = function () {
      var n = parseInt(castka || '0', 10);
      var text = cislo.format(n).replace(/\s/g, ' ');
      cisloEl.textContent = text;
      cisloEl.className = text.length >= 7 ? 'd6' : text.length >= 5 ? 'd5' : '';
      castkaEl.classList.toggle('nula', n === 0);
      odeslat.disabled = n === 0;
      if (n === 0) {
        napoveda.textContent = 'Napište částku, kterou jste vybrali.';
        napoveda.classList.remove('ok');
      } else {
        napoveda.textContent = zpusob === 'karta'
          ? 'Zákazník zaplatil kartou nebo QR ' + kc(n) + '.'
          : 'Vybral jsem hotově ' + kc(n) + '.';
        napoveda.classList.add('ok');
      }
      stitekEl.textContent = zpusob === 'karta' ? 'Platba kartou nebo QR' : 'Hotovost od zákazníka';
    };

    var vykresliPrehled = function (nova) {
      var soucet = 0, kartou = 0;
      radkyEl.innerHTML = '';
      for (var i = platby.length - 1; i >= 0; i--) {
        var p = platby[i];
        soucet += p.kolik;
        if (p.karta) kartou += p.kolik;
        var li = document.createElement('li');
        if (nova && i === platby.length - 1) li.className = 'nova';
        li.innerHTML = '<span class="cas"></span><span class="kolik"></span><span class="ods">Odesláno</span>';
        li.querySelector('.cas').textContent = p.cas;
        var k = li.querySelector('.kolik');
        k.textContent = kc(p.kolik);
        var pozn = p.karta ? 'kartou / QR' : p.pozn;
        if (pozn) { var s = document.createElement('small'); s.textContent = pozn; k.appendChild(s); }
        radkyEl.appendChild(li);
      }
      celkemEl.textContent = kc(soucet);
      pocetEl.textContent = trzby(platby.length);
      var rr = el('tf-r-radky');
      rr.innerHTML = '';
      platby.forEach(function (p) {
        var li = document.createElement('li');
        li.innerHTML = '<span class="cas"></span><span class="kolik"></span><span class="ods">Odesláno</span>';
        li.querySelector('.cas').textContent = p.cas;
        var k = li.querySelector('.kolik');
        k.textContent = kc(p.kolik);
        var pozn = p.karta ? 'kartou / QR' : p.pozn;
        if (pozn) { var s = document.createElement('small'); s.textContent = pozn; k.appendChild(s); }
        rr.appendChild(li);
      });
      el('tf-r-celkem').textContent = kc(soucet);
      el('tf-r-pocet').textContent = trzby(platby.length);
      var kasa = el('tf-kasa');
      kasa.innerHTML = 'V kase má být <b></b>.' + (kartou ? ' Kartou a QR přišlo <b></b>.' : '');
      var bb = kasa.querySelectorAll('b');
      bb[0].textContent = kc(soucet - kartou);
      if (bb[1]) bb[1].textContent = kc(kartou);
    };

    var ukaz = function (kterou) {
      var obrazovky = { platba: obrPlatba, prehled: obrPrehled, report: obrReport };
      Object.keys(obrazovky).forEach(function (k) { obrazovky[k].hidden = k !== kterou; });
      var cil = obrazovky[kterou];
      cil.classList.remove('prijezd');
      void cil.offsetWidth;
      cil.classList.add('prijezd');
    };

    var klavesa = function (k) {
      if (obrPlatba.hidden || zivy.classList.contains('posila')) return;
      if (k === 'C') castka = '';
      else if (k === 'B') castka = castka.slice(0, -1);
      else if (castka.length < 6 && !(castka === '' && k === '0')) castka += k;
      vykresliCastku();
    };

    var posli = function () {
      var n = parseInt(castka || '0', 10);
      if (!n || zivy.classList.contains('posila')) return;
      zivy.classList.add('posila');
      odeslat.classList.remove('vyzva-k-odeslani');
      var rychle = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(function () {
        zivy.classList.remove('posila');
        platby.push({ cas: cas(), kolik: n, karta: zpusob === 'karta' });
        minuta += 3;
        hodiny.textContent = cas();
        castka = '';
        vykresliCastku();
        vykresliPrehled(true);
        ukaz('prehled');
      }, rychle ? 200 : 900);
    };

    zivy.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !zivy.contains(b)) return;
      if (b.dataset.k) klavesa(b.dataset.k);
      else if (b.dataset.zpusob) {
        zpusob = b.dataset.zpusob;
        zivy.querySelectorAll('[data-zpusob]').forEach(function (x) {
          x.setAttribute('aria-checked', String(x === b));
        });
        vykresliCastku();
      } else if (b === odeslat) posli();
      else if (b.dataset.akce === 'nova') ukaz('platba');
      else if (b.dataset.akce === 'report') ukaz('report');
      else if (b.dataset.akce === 'zpet') ukaz('prehled');
      else if (b.dataset.akce === 'zrusit') { castka = ''; vykresliCastku(); ukaz('prehled'); }
    });

    // Psát jde i klávesnicí počítače, když je kurzor v ukázce
    zivy.addEventListener('keydown', function (e) {
      var k = null;
      if (/^[0-9]$/.test(e.key)) k = e.key;
      else if (e.key === 'Backspace') k = 'B';
      else if (e.key === 'Delete' || e.key === 'Escape') k = 'C';
      else if (e.key === 'Enter' && !obrPlatba.hidden && !odeslat.disabled && e.target.tagName !== 'BUTTON') { e.preventDefault(); posli(); return; }
      if (k === null) return;
      e.preventDefault();
      klavesa(k);
      var tl = zivy.querySelector('[data-k="' + k + '"]');
      if (tl) { tl.classList.add('stisk'); setTimeout(function () { tl.classList.remove('stisk'); }, 110); }
    });

    vykresliCastku();
    vykresliPrehled(false);

    // Když si návštěvník ukázky nevšímá, telefon sám napíše částku a ukáže na Odeslat.
    // Jen jednou, jen když je ukázka vidět a jen bez omezeného pohybu.
    var sahl = false;
    ['pointerdown', 'keydown'].forEach(function (u) { zivy.addEventListener(u, function () { sahl = true; }, { once: true }); });
    var predved = function () {
      var cifry = ['1', '2', '5', '0'];
      var i = 0;
      var dalsi = function () {
        if (sahl || obrPlatba.hidden) return;
        if (i < cifry.length) {
          var tl = zivy.querySelector('[data-k="' + cifry[i] + '"]');
          tl.classList.add('stisk');
          setTimeout(function () { tl.classList.remove('stisk'); }, 110);
          klavesa(cifry[i++]);
          setTimeout(dalsi, 260);
        } else {
          odeslat.classList.add('vyzva-k-odeslani');
        }
      };
      dalsi();
    };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      var hlidac = new IntersectionObserver(function (z) {
        if (!z[0].isIntersecting) return;
        hlidac.disconnect();
        setTimeout(function () { if (!sahl && castka === '') predved(); }, 1400);
      }, { threshold: 0.35 });
      hlidac.observe(zivy);
    }
  }

  // ---------- Ručně kreslené prvky: nakreslí se, až na ně člověk dojede ----------
  var kresby = document.querySelectorAll('[data-kresli]');
  if ('IntersectionObserver' in window) {
    var hk = new IntersectionObserver(function (zaznamy) {
      zaznamy.forEach(function (z) {
        if (!z.isIntersecting) return;
        hk.unobserve(z.target);
        z.target.classList.add('kresli');
      });
    }, { threshold: 0.2 });
    kresby.forEach(function (k) { hk.observe(k); });
  } else kresby.forEach(function (k) { k.classList.add('kresli'); });

  // ---------- Odkaz na otázku: rovnou ji rozbalí ----------
  function otevriOtazku() {
    var d = location.hash && document.getElementById(location.hash.slice(1));
    if (d && d.tagName === 'DETAILS') d.open = true;
  }
  window.addEventListener('hashchange', otevriOtazku);
  otevriOtazku();

  // ---------- Galerie ----------
  var pas = document.getElementById('pas');
  if (pas) {
    var sipky = document.querySelectorAll('.sipka');
    var krok = function () {
      var li = pas.querySelector('li');
      return li ? li.getBoundingClientRect().width + parseFloat(getComputedStyle(pas).columnGap || '0') : 300;
    };
    var stav = function () {
      var max = pas.scrollWidth - pas.clientWidth - 2;
      sipky[0].disabled = pas.scrollLeft <= 2;
      sipky[1].disabled = pas.scrollLeft >= max;
      pas.classList.toggle('na-konci', pas.scrollLeft >= max);
    };
    sipky.forEach(function (s) {
      s.addEventListener('click', function () {
        pas.scrollBy({ left: krok() * Number(s.dataset.smer), behavior: 'smooth' });
      });
    });
    pas.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        pas.scrollBy({ left: krok() * (e.key === 'ArrowRight' ? 1 : -1), behavior: 'smooth' });
      }
    });
    pas.addEventListener('scroll', stav, { passive: true });
    window.addEventListener('resize', stav);
    stav();
  }

  // ---------- Odpočet ----------
  var odpocet = document.getElementById('odpocet');
  if (odpocet) {
    var dnes = new Date(); dnes.setHours(0, 0, 0, 0);
    var zbyva = Math.round((new Date(2027, 0, 1) - dnes) / 86400000);
    if (zbyva > 0) {
      var slovo = zbyva === 1 ? 'den' : zbyva <= 4 ? 'dny' : 'dní';
      var sloveso = zbyva >= 2 && zbyva <= 4 ? 'Zbývají' : 'Zbývá';
      odpocet.innerHTML = sloveso + ' <b>' + zbyva + '</b> ' + slovo + '.';
      odpocet.hidden = false;
    } else if (zbyva > -60) {
      odpocet.textContent = 'Evidence už platí.';
      odpocet.hidden = false;
    }
  }
})();
