"""Build self-hosted CJK webfont shards; run with the local deps directory on sys.path."""
from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from hashlib import sha1, sha256
from pathlib import Path
import json
import re
import sys
from urllib.request import urlopen

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
sys.path.insert(0, str(HERE / 'deps'))
from fontTools.ttLib import TTFont
from fontTools.subset import Options, Subsetter
from fontTools.varLib.instancer import instantiateVariableFont

SOURCES = json.loads((HERE / 'sources.json').read_text('utf-8'))
(HERE / 'source').mkdir(exist_ok=True)
OUT = ROOT / 'assets/fonts/chinese'
OUT.mkdir(parents=True, exist_ok=True)

def download(item):
    key, source = item
    target = HERE / 'source' / source['name']
    if not target.exists():
        with urlopen(source['download_url'], timeout=60) as response:
            target.write_bytes(response.read())
    data = target.read_bytes()
    blob = sha1(b'blob ' + str(len(data)).encode() + b'\0' + data).hexdigest()
    if blob != source['sha']:
        raise ValueError(f'{key}: source Git blob mismatch')
    print(f'{key}: source verified ({len(data)} bytes)', flush=True)
    return key, target

def cjk(cp):
    return (0x2000 <= cp <= 0x206f or 0x2e80 <= cp <= 0xa4cf or
            0xf900 <= cp <= 0xfaff or 0xfe10 <= cp <= 0xffef or
            0x20000 <= cp <= 0x323af)

def unicode_ranges(points):
    ranges = []
    for cp in sorted(points):
        if ranges and cp == ranges[-1][1] + 1:
            ranges[-1][1] = cp
        else:
            ranges.append([cp, cp])
    return ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in ranges)

common = set()
for first in range(0xb0, 0xd8):
    for second in range(0xa1, 0xff):
        try:
            common.add(ord(bytes([first, second]).decode('gb2312')))
        except (UnicodeDecodeError, TypeError):
            pass
for path in [ROOT / 'index.html', ROOT / 'study.js', ROOT / 'room/index.html', *sorted((ROOT / 'room/game').glob('*.js'))]:
    common.update(ord(ch) for ch in path.read_text('utf-8') if cjk(ord(ch)))
common.update(cp for cp in range(0x2000, 0x2070))
common.update(cp for cp in range(0x3000, 0x3100))
common.update(cp for cp in range(0xff00, 0xfff0))

paths = dict(ThreadPoolExecutor(max_workers=2).map(download, SOURCES.items()))
records = []
css = ['/* Local OFL CJK fonts. Core preloaded; full supported Chinese coverage loads by unicode-range. */']
for key, family, aliases in [('wenkai', 'Study WenKai', ['Noto Sans SC']), ('song', 'Study Song', ['Noto Serif SC'])]:
    font = TTFont(paths[key])
    if 'fvar' in font:
        font = instantiateVariableFont(font, {'wght': 400}, inplace=True)
    supported = {cp for cp in font.getBestCmap() if cjk(cp)}
    core = supported & common
    rest = sorted(supported - core)
    groups = [('core', core)] + [(f'extended-{i // 2048 + 1:02}', set(rest[i:i + 2048])) for i in range(0, len(rest), 2048)]
    delivered = set()
    for label, points in groups:
        current = deepcopy(font)
        options = Options()
        options.flavor = 'woff2'
        options.recalc_timestamp = False
        options.notdef_outline = True
        subset = Subsetter(options=options)
        subset.populate(unicodes=points)
        subset.subset(current)
        filename = f'{key}-{label}.woff2'
        target = OUT / filename
        current.flavor = 'woff2'
        current.save(target)
        actual = set(TTFont(target).getBestCmap())
        if not points <= actual:
            raise ValueError(f'{filename}: missing glyphs')
        delivered |= actual
        range_text = unicode_ranges(points)
        for name in [family, *aliases]:
            css.append(f'@font-face{{font-family:"{name}";src:url("chinese/{filename}") format("woff2");font-style:normal;font-weight:400;font-display:swap;unicode-range:{range_text}}}')
        records.append({'file': 'chinese/' + filename, 'family': family, 'bytes': target.stat().st_size, 'sha256': sha256(target.read_bytes()).hexdigest(), 'glyphs': len(points), 'range': range_text})
        print(f'{filename}: {target.stat().st_size} bytes / {len(points)} characters', flush=True)
    if not supported <= delivered:
        raise ValueError(f'{family}: incomplete supported Chinese coverage')
    print(f'{family}: all {len(supported)} supported CJK characters retained', flush=True)

(ROOT / 'assets/fonts/chinese.css').write_text('\n'.join(css) + '\n', 'utf-8')
manifest = {'purpose':'Self-hosted Chinese voice and reading faces, no OS installation or remote font requests at runtime.', 'weight':400, 'sources':SOURCES, 'build':'FontTools static 400 instance for Noto Serif SC; lossless outlines, CJK glyph subsetting and WOFF2 conversion. Common Chinese and actual interface copy in core, all remaining source-supported CJK characters in lazy shards.', 'licenses':['OFL-LXGWWenKai.txt','OFL-NotoSerifSC.txt'], 'files':records}
(ROOT / 'assets/fonts/chinese-sources.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n','utf-8')
print(json.dumps({'files':len(records), 'coreBytes':sum(row['bytes'] for row in records if '-core.' in row['file']), 'totalBytes':sum(row['bytes'] for row in records)}),flush=True)
