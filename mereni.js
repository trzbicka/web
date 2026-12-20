// Počítadlo návštěv bez cookies. Pošle na náš server licencí jen stránku,
// odkud návštěvník přišel a jestli klepl na Stáhnout. Viz /soukromi/.
(function () {
  if (location.hostname !== 'trzbicka.cz' && location.hostname !== 'www.trzbicka.cz') return;
  var ADRESA = 'https://licence.trzbicka.cz/api/n';
  var utm = null;
  try { utm = new URLSearchParams(location.search).get('utm_source'); } catch (e) {}

  function posli(druh) {
    var telo = JSON.stringify({ d: druh, c: location.pathname, r: document.referrer, u: utm });
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(ADRESA, new Blob([telo], { type: 'text/plain' }))) return;
    } catch (e) {}
    try { fetch(ADRESA, { method: 'POST', body: telo, keepalive: true, mode: 'no-cors' }); } catch (e) {}
  }

  posli('stranka');
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href$=".apk"]') : null;
    if (a) posli('stazeni');
  }, true);
})();
