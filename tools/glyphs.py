# Writes hooks/glyphs.ts: the outlines of the glyphs the poems use, from Long Cang.
import os, re, sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen

font_path, poems_path, out_path = sys.argv[1:4]
font = TTFont(font_path)
units = font['head'].unitsPerEm
# The brush's rough edge is drawn with far more points than show at the size a
# poem is set. Each outline is set down as short straight strokes that keep
# within `ROUGH` thousandths of an em of it: a tenth of a pixel, at 46 pixels.
ROUGH = float(os.environ.get('ROUGH', '2.5'))
em = 1000
k = em / units


def curve(p0, p1, p2, steps=8):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in (i / steps for i in range(1, steps + 1))]


def contours(name):
    """The glyph's closed outlines as points, y running down as on screen."""
    pen = DecomposingRecordingPen(glyphs)
    glyphs[name].draw(pen)
    out, now = [], []
    for op, args in pen.value:
        if op == 'moveTo':
            now = [args[0]]
        elif op == 'lineTo':
            now.append(args[0])
        elif op == 'qCurveTo':
            # Between two control points a TrueType curve passes their middle.
            if args[-1] is None:
                args = args[:-1]
                start = ((args[-1][0] + args[0][0]) / 2, (args[-1][1] + args[0][1]) / 2)
                now, args = [start], (*args, start)
            controls = args[:-1]
            for i, c in enumerate(controls):
                end = args[-1] if i == len(controls) - 1 else ((c[0] + controls[i + 1][0]) / 2, (c[1] + controls[i + 1][1]) / 2)
                now += curve(now[-1], c, end)
        elif op in ('closePath', 'endPath') and len(now) > 2:
            out.append([(x * k, -y * k) for x, y in now])
    return out


def thinned(points):
    """The fewest of the points that keep within ROUGH of them all (Douglas and Peucker)."""
    keep = {0, len(points) - 1}
    spans = [(0, len(points) - 1)]
    while spans:
        a, b = spans.pop()
        (ax, ay), (bx, by) = points[a], points[b]
        dx, dy = bx - ax, by - ay
        far, at = 0, None
        for i in range(a + 1, b):
            px, py = points[i][0] - ax, points[i][1] - ay
            t = 0 if dx == dy == 0 else max(0, min(1, (px * dx + py * dy) / (dx * dx + dy * dy)))
            off = ((px - t * dx) ** 2 + (py - t * dy) ** 2) ** 0.5
            if off > far:
                far, at = off, i
        if at is not None and far > ROUGH:
            keep.add(at)
            spans += [(a, at), (at, b)]
    return [points[i] for i in sorted(keep)]


def outline(name):
    out = ''
    for points in contours(name):
        # Closed: cut at the point furthest from the first, so both halves have ends that stay.
        x0, y0 = points[0]
        far = max(range(len(points)), key=lambda i: (points[i][0] - x0) ** 2 + (points[i][1] - y0) ** 2)
        line = thinned(points[: far + 1])[:-1] + thinned(points[far:] + points[:1])[:-1]
        cells = [(round(x), round(y)) for x, y in line]
        cells = [c for i, c in enumerate(cells) if i == 0 or c != cells[i - 1]]
        out += 'M' + ' '.join(f'{x} {y}' for x, y in cells[:1]) + 'L' + ' '.join(f'{x} {y}' for x, y in cells[1:]) + 'Z'
    # A minus sign parts two numbers as well as a space does.
    return out.replace(' -', '-')


cmap = font.getBestCmap()
glyphs = font.getGlyphSet()

src = open(poems_path, encoding='utf-8').read()
lines = re.findall(r"^\s*\['([^']+)',", src, flags=re.M)
chars = sorted(set(''.join(lines) + '北星际指南·远征航段距还有天终点已过程'))
chars = [c for c in chars if not c.isspace()]

rows, missing, total = [], [], 0
for c in chars:
    name = cmap.get(ord(c))
    if name is None:
        missing.append(c); continue
    d = outline(name)
    adv = round(font['hmtx'][name][0] * k)
    total += len(d)
    rows.append(f"  {c!r}: [{adv}, '{d}'],")
open(out_path, 'w', encoding='utf-8').write(
    "// Outlines of the glyphs the poems use, from Long Cang (龙藏体), Copyright 2018 The Long\n"
    "// Cang Project Authors, under the SIL Open Font License 1.1 (see LICENSE-LongCang.txt).\n"
    "// Generated: a scene can load no font, so the brush is carried as paths. y runs down.\n"
    "// A poem that uses a glyph not listed here is set in the system's 行楷 instead.\n\n"
    f"/** Font units to the em. */\nexport const EM = {em}\n\n"
    "/** Each glyph: how far it advances, and its outline. */\n"
    "export const GLYPHS: Readonly<Record<string, readonly [advance: number, outline: string]>> = {\n"
    + "\n".join(rows) + "\n}\n")
print('em', em, 'glyphs', len(rows), 'missing', ''.join(missing) or 'none', 'avg path chars', total // max(1, len(rows)), 'total', total)
longest = max(lines, key=len)
print('longest line', len(longest), 'chars; its outlines:', sum(len(r) for r in rows if r[3] in longest))
