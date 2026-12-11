"""Build offline spatial font; pip install fonttools. Original Be Vietnam Pro
outlines and metrics are retained; DejaVu supplies only missing codepoints.
Pass a licensed DejaVuSans.ttf as argv[1]. No network or runtime resolver.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from sys import argv
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem
from fontTools import subset
from fontTools.merge import Merger
root = Path(__file__).resolve().parents[2]
base = root / 'assets/immersive/fonts/BeVietnamPro-Regular.ttf'
primary = TTFont(base)
fallback = TTFont(argv[1])
options = subset.Options()
options.layout_features = []
sub = subset.Subsetter(options=options)
sub.populate(unicodes=set(fallback.getBestCmap()) - set(primary.getBestCmap()))
sub.subset(fallback)
scale_upem(fallback, primary['head'].unitsPerEm)
with TemporaryDirectory() as temp:
    extra = Path(temp) / 'fallback.ttf'
    fallback.save(extra)
    merged = Merger().merge([str(base), str(extra)])
for attr in ['ascent', 'descent', 'lineGap']:
    setattr(merged['hhea'], attr, getattr(primary['hhea'], attr))
for attr in ['sTypoAscender', 'sTypoDescender', 'sTypoLineGap', 'usWinAscent', 'usWinDescent']:
    setattr(merged['OS/2'], attr, getattr(primary['OS/2'], attr))
for record in merged['name'].names:
    if record.nameID in [1, 2, 3, 4, 6, 16, 17]:
        copy = 'Regular' if record.nameID in [2, 17] else 'MenniSpatial-Regular' if record.nameID == 6 else 'Menni Spatial'
        record.string = copy.encode(record.getEncoding())
for char, glyph in primary.getBestCmap().items():
    assert merged.getBestCmap()[char] == glyph
    assert primary['hmtx'][glyph] == merged['hmtx'][glyph]
    assert primary['glyf'][glyph].compile(primary['glyf']) == merged['glyf'][glyph].compile(merged['glyf'])
merged.recalcTimestamp = False
merged['head'].created = primary['head'].created
merged['head'].modified = primary['head'].modified
output = root / 'assets/immersive/fonts/MenniSpatial-Regular.ttf'
merged.save(output)
public = root / 'source/public/assets/immersive/fonts/MenniSpatial-Regular.ttf'
public.write_bytes(output.read_bytes())
print('SPATIAL_FONT_PASS: every original cmap, glyph outline and advance retained; local symbols added')
