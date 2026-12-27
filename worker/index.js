// Web trzbicka.cz na Cloudflare. Soubory z _site podává Cloudflare sám.
// Tenhle kód řeší jen to, co hostování souborů neumí:
//   1. přesměrování z http na https a z www na adresu bez www
//   2. video po částech, bez toho ho Safari na iPhonu nepřehraje
const DOMENA = 'trzbicka.cz';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const www = url.hostname === `www.${DOMENA}`;
    if (url.protocol === 'http:' || www) {
      url.protocol = 'https:';
      if (www) url.hostname = DOMENA;
      return Response.redirect(url.href, 301);
    }

    const odpoved = await env.ASSETS.fetch(request);
    if (!url.pathname.startsWith('/video/') || odpoved.status !== 200) return odpoved;
    return poCastech(request, odpoved);
  },
};

async function poCastech(request, odpoved) {
  const hlavicky = new Headers(odpoved.headers);
  hlavicky.set('Accept-Ranges', 'bytes');
  const rozsah = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  const jinaVerze = request.headers.has('If-Range') && request.headers.get('If-Range') !== odpoved.headers.get('ETag');
  if (request.method !== 'GET' || !rozsah || (!rozsah[1] && !rozsah[2]) || jinaVerze) {
    return new Response(odpoved.body, { status: 200, headers: hlavicky });
  }

  const data = await odpoved.arrayBuffer();
  const delka = data.byteLength;
  // "bytes=-500" znamená posledních 500 bajtů
  const od = rozsah[1] ? Number(rozsah[1]) : Math.max(0, delka - Number(rozsah[2]));
  const az = rozsah[1] && rozsah[2] ? Math.min(Number(rozsah[2]), delka - 1) : delka - 1;
  if (od >= delka || od > az) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${delka}` } });
  }
  hlavicky.set('Content-Range', `bytes ${od}-${az}/${delka}`);
  hlavicky.set('Content-Length', String(az - od + 1));
  return new Response(data.slice(od, az + 1), { status: 206, headers: hlavicky });
}
