"""Sestaví web do složky _site.

Články leží ve složce clanky/ jako HTML s hlavičkou (nadpis, popis, datum).
Článek s budoucím datem se nevydá. GitHub Actions web staví a nahrává každou noc,
takže články vycházejí samy v den, který mají v hlavičce.

Spuštění: python stavba.py            (jen vydané články)
          python stavba.py --vse      (náhled všech, i budoucích)
"""

import datetime as dt
import hashlib
import html
import json
import re
import shutil
import sys
from pathlib import Path

WEB = 'https://trzbicka.cz'
KOREN = Path(__file__).resolve().parent
VYSTUP = KOREN / '_site'
# Návody, které lidé hledají nejčastěji. Na úvodní stránce jsou v tomhle pořadí.
NA_UVOD = ['koho-se-tyka-eet-2-0', 'eet-v-mobilu', 'porovnani-aplikaci-eet-2-0', 'certifikat-eet-2-0', 'jak-poznat-ze-je-trzba-nahlasena', 'vyjimky-eet']
NEKOPIROVAT = {'_site', 'oznam.py', 'clanky', 'sablony', 'stavba.py', 'nasadit.sh', 'worker', 'wrangler.jsonc', 'CNAME', '__pycache__'}

MESICE = ['ledna', 'února', 'března', 'dubna', 'května', 'června', 'července',
          'srpna', 'září', 'října', 'listopadu', 'prosince']


def dnes():
    try:
        from zoneinfo import ZoneInfo
        return dt.datetime.now(ZoneInfo('Europe/Prague')).date()
    except Exception:
        return (dt.datetime.utcnow() + dt.timedelta(hours=1)).date()


def cesky(d):
    return f'{d.day}. {MESICE[d.month - 1]} {d.year}'


def nacti_clanky():
    clanky = []
    for soubor in sorted((KOREN / 'clanky').glob('*.html')):
        text = soubor.read_text(encoding='utf-8')
        hlava, telo = text.split('\n---\n', 1)
        meta = {}
        for radek in hlava.strip().splitlines():
            klic, hodnota = radek.split(':', 1)
            meta[klic.strip()] = hodnota.strip()
        for povinne in ('nadpis', 'popis', 'datum'):
            if povinne not in meta:
                sys.exit(f'{soubor.name}: chybí {povinne}')
        slova = len(re.sub(r'<[^>]+>', ' ', telo).split())
        clanky.append({
            'slug': soubor.stem,
            'nadpis': meta['nadpis'],
            'titulek': meta.get('titulek', meta['nadpis']),
            'popis': meta['popis'],
            'datum': dt.date.fromisoformat(meta['datum']),
            'upraveno': dt.date.fromisoformat(meta.get('upraveno', meta['datum'])),
            'telo': telo.strip(),
            'minut': max(2, round(slova / 200)),
        })
    clanky.sort(key=lambda c: (c['datum'], c['slug']), reverse=True)
    return clanky


def sablona(jmeno):
    return (KOREN / 'sablony' / jmeno).read_text(encoding='utf-8')


def stranka(titulek, popis, cesta, obsah, typ='website', ld=None):
    e = html.escape
    ld_html = ''
    if ld:
        ld_html = '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>\n'
    return (sablona('stranka.html')
            .replace('{{titulek}}', e(titulek))
            .replace('{{popis}}', e(popis, quote=True))
            .replace('{{url}}', WEB + cesta)
            .replace('{{typ}}', typ)
            .replace('{{ld}}', ld_html)
            .replace('{{hlavicka}}', sablona('hlavicka.html'))
            .replace('{{paticka}}', sablona('paticka.html'))
            .replace('{{obsah}}', obsah))


def seznam(clanky, trida='navody', jen_nadpisy=False):
    e = html.escape
    polozky = []
    for c in clanky:
        if jen_nadpisy:
            polozky.append(f'<li><a href="/blog/{c["slug"]}/"><span class="n-nadpis">{e(c["nadpis"])}</span></a></li>')
            continue
        polozky.append(
            f'<li><a href="/blog/{c["slug"]}/"><span class="n-nadpis">{e(c["nadpis"])}</span>'
            f'<span class="n-popis">{e(c["popis"])}</span>'
            f'<time datetime="{c["datum"].isoformat()}">{cesky(c["datum"])}</time></a></li>')
    return f'<ul class="{trida}">\n' + '\n'.join(polozky) + '\n</ul>'


def otazky_ld(text):
    """Časté otázky z úvodní stránky ve formátu pro vyhledávače a AI. Bere je z HTML, takže se nerozejdou."""
    otazky = []
    for otazka, odpoved in re.findall(r'<details[^>]*>\s*<summary>(.*?)</summary>\s*(.*?)\s*</details>', text, flags=re.S):
        cisty = lambda s: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', s))).strip()
        otazky.append({'@type': 'Question', 'name': cisty(otazka),
                       'acceptedAnswer': {'@type': 'Answer', 'text': cisty(odpoved)}})
    ld = {'@context': 'https://schema.org', '@type': 'FAQPage', 'inLanguage': 'cs', 'mainEntity': otazky}
    return '<script type="application/ld+json">' + json.dumps(ld, ensure_ascii=False) + '</script>\n'


def llms_txt(clanky):
    """Stručný přehled webu pro AI nástroje. Google ho nepoužívá, jiným nástrojům ušetří čas."""
    radky = (KOREN / 'sablony' / 'llms.txt').read_text(encoding='utf-8').rstrip().split('\n')
    radky += ['', '## Návody k EET 2.0', '']
    radky += [f'- [{c["nadpis"]}]({WEB}/blog/{c["slug"]}/): {c["popis"]}' for c in clanky]
    return '\n'.join(radky) + '\n'


def postav(vse=False):
    den = dnes()
    clanky = [c for c in nacti_clanky() if vse or c['datum'] <= den]

    if VYSTUP.exists():
        shutil.rmtree(VYSTUP)
    VYSTUP.mkdir()
    for polozka in KOREN.iterdir():
        if polozka.name in NEKOPIROVAT or polozka.name.startswith('.'):
            continue
        cil = VYSTUP / polozka.name
        if polozka.is_dir():
            shutil.copytree(polozka, cil)
        else:
            shutil.copy2(polozka, cil)

    # Úvodní stránka: vybrané návody místo značky.
    uvod = VYSTUP / 'index.html'
    text = uvod.read_text(encoding='utf-8')
    if clanky:
        text = text.replace('<!--NAVODY-->', seznam(sorted((c for c in clanky if c['slug'] in NA_UVOD), key=lambda c: NA_UVOD.index(c['slug'])), 'navody kratce', jen_nadpisy=True))
    else:
        text = re.sub(r'<section class="cast" id="navody">.*?</section>\s*', '', text, flags=re.S)
    text = text.replace('</head>', otazky_ld(text) + '</head>', 1)
    uvod.write_text(text, encoding='utf-8')

    # Jednotlivé články.
    e = html.escape
    for c in clanky:
        dalsi = [x for x in clanky if x is not c][:3]
        dalsi_html = ''
        if dalsi:
            dalsi_html = '<aside class="dalsi"><h2>Další návody</h2>\n' + seznam(dalsi) + '\n</aside>'
        meta = f'<p class="platnost"><time datetime="{c["datum"].isoformat()}">{cesky(c["datum"])}</time>, čtení na {c["minut"]} minuty</p>' \
            if c['minut'] <= 4 else \
            f'<p class="platnost"><time datetime="{c["datum"].isoformat()}">{cesky(c["datum"])}</time>, čtení na {c["minut"]} minut</p>'
        obsah = (
            '<main class="wrap">\n<article class="text clanek">\n'
            '<nav class="drobky" aria-label="Kde jste"><a href="/blog/">Návody</a></nav>\n'
            f'<h1>{e(c["nadpis"])}</h1>\n{meta}\n{c["telo"]}\n'
            f'{sablona("vyzva.html")}\n</article>\n{dalsi_html}\n</main>'
        )
        ld = {
            '@context': 'https://schema.org',
            '@type': 'Article',
            'headline': c['nadpis'],
            'description': c['popis'],
            'datePublished': c['datum'].isoformat(),
            'dateModified': c['upraveno'].isoformat(),
            'inLanguage': 'cs',
            'image': WEB + '/snimky/nahled.png',
            'mainEntityOfPage': f'{WEB}/blog/{c["slug"]}/',
            'author': {'@type': 'Person', 'name': 'Maxmilián Ottomanský'},
            'publisher': {'@type': 'Organization', 'name': 'Tržbička', 'url': WEB + '/',
                          'logo': {'@type': 'ImageObject', 'url': WEB + '/favicon.png'}},
        }
        slozka = VYSTUP / 'blog' / c['slug']
        slozka.mkdir(parents=True)
        (slozka / 'index.html').write_text(
            stranka(c['titulek'] + ': Tržbička', c['popis'], f'/blog/{c["slug"]}/', obsah, 'article', ld),
            encoding='utf-8')

    # Přehled návodů.
    obsah = (
        '<main class="wrap">\n<div class="text blog">\n'
        '<h1>Návody k evidenci tržeb</h1>\n'
        '<p class="shrnuti">EET 2.0 platí od 1. ledna 2027. Tady najdete, jak získat certifikát, co se eviduje '
        'a jak to celé zvládnout s telefonem. Píšeme pro živnostníky, kteří chtějí mít evidenci z krku.</p>\n'
        + (seznam(clanky) if clanky else '<p>První návod brzy přidáme.</p>') +
        '\n</div>\n</main>'
    )
    (VYSTUP / 'blog').mkdir(exist_ok=True)
    (VYSTUP / 'blog' / 'index.html').write_text(
        stranka('Návody k EET 2.0 pro živnostníky: Tržbička',
                'Jak získat certifikát pro EET 2.0, co se eviduje, jak funguje EET OFF a jak evidovat tržby v telefonu.',
                '/blog/', obsah),
        encoding='utf-8')

    # Stránka pro adresu, která na webu není.
    (VYSTUP / '404.html').write_text(
        stranka('Stránka tu není: Tržbička', 'Tahle adresa na webu Tržbičky není.', '/',
                '<main class="wrap">\n<div class="text">\n<h1>Tahle stránka tu není</h1>\n'
                '<p>Adresa je asi špatně opsaná. Zkuste <a href="/">úvodní stránku</a> nebo <a href="/blog/">návody</a>.</p>\n'
                '</div>\n</main>'),
        encoding='utf-8')

    # Mapa webu pro vyhledávače.
    posledni = max([c['upraveno'] for c in clanky], default=den)
    adresy = [('/', posledni), ('/blog/', posledni), ('/soukromi/', dt.date(2026, 12, 27))]
    adresy += [(f'/blog/{c["slug"]}/', c['upraveno']) for c in clanky]
    xml = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for cesta, zmena in adresy:
        xml.append(f'<url><loc>{WEB}{cesta}</loc><lastmod>{zmena.isoformat()}</lastmod></url>')
    xml.append('</urlset>')
    (VYSTUP / 'sitemap.xml').write_text('\n'.join(xml) + '\n', encoding='utf-8')
    (VYSTUP / 'robots.txt').write_text(f'User-agent: *\nAllow: /\n\nSitemap: {WEB}/sitemap.xml\n', encoding='utf-8')

    (VYSTUP / 'llms.txt').write_text(llms_txt(clanky), encoding='utf-8')

    # Styl a skript dostanou v odkazu otisk obsahu, aby prohlížeče po změně nebraly starou verzi
    otisky = {}
    for soubor in ('styl.css', 'ukazka.js'):
        otisky[soubor] = hashlib.sha256((KOREN / soubor).read_bytes()).hexdigest()[:10]
    for h in VYSTUP.rglob('*.html'):
        text = h.read_text(encoding='utf-8')
        for soubor, otisk in otisky.items():
            text = text.replace(f'"/{soubor}"', f'"/{soubor}?v={otisk}"')
        h.write_text(text, encoding='utf-8')

    print(f'Hotovo, vydané články: {len(clanky)} ({den.isoformat()}).')


if __name__ == '__main__':
    postav(vse='--vse' in sys.argv)
