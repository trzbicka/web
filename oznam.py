"""Oznámí Seznamu a Bingu nové a změněné stránky (protokol IndexNow).

Bere je z hotové mapy webu: jen ty, které mají dnešní nebo včerejší datum.
Google tenhle protokol nepodporuje, ten čte mapu webu sám.
Klíč je veřejný, leží i na webu, a dokazuje jen to, že web je náš.

Spuštění: python3 oznam.py           (pošle)
          python3 oznam.py --nanecisto  (jen vypíše)
"""

import datetime as dt
import json
import re
import sys
import urllib.request
from pathlib import Path

KLIC = '4f0c9d1be27a4c6f8a35d7e2b9106c84'
KAM = ['https://search.seznam.cz/indexnow', 'https://www.bing.com/indexnow']
mapa = (Path(__file__).resolve().parent / '_site' / 'sitemap.xml').read_text(encoding='utf-8')
od = (dt.date.today() - dt.timedelta(days=1)).isoformat()
adresy = [a for a, d in re.findall(r'<loc>(.*?)</loc><lastmod>(.*?)</lastmod>', mapa) if d >= od]
print('\n'.join(adresy) or 'Nic nového.')
if adresy and '--nanecisto' not in sys.argv:
    telo = json.dumps({'host': 'trzbicka.cz', 'key': KLIC, 'keyLocation': f'https://trzbicka.cz/{KLIC}.txt', 'urlList': adresy}).encode()
    for kam in KAM:
        try:
            r = urllib.request.urlopen(urllib.request.Request(kam, data=telo, headers={'Content-Type': 'application/json; charset=utf-8'}), timeout=20)
            print(kam, r.status)
        except Exception as e:
            print(kam, 'nepřijal:', e)
