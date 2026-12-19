"""Turns the golem's Blender file into client/models/golem.bin.   pip install bpy==5.2.2; python export-golem.py <Cairn_Stone.blend>
Every loose stone is given to one bone; every face keeps its paint row (six tones, dark to light) so the game can shade it live with the same rule."""
import bpy, sys, os, struct
from array import array
from collections import defaultdict, Counter
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1]), use_scripts=False)
ROWS = [r.split() for r in ['22273f 394359 58697a 899b9c bbc6b3 f3e5b5', '181d33 2a334d 42516a 66798a 93a6a5 d2d3b7', '101425 1c2138 2b334a 404c60 5c7079 87978e', '512d2a 9b512d cb7937 efa945 ffda70 fff1ac', '182b35 28463f 50683d 889342 b4b84f e5d574', '101c2e 142d37 215045 387254 619453 b3bd61', '102635 1a433e 315f4b 547851 8f9d4a d2cd6a', '391e44 602859 8c3676 b64b9a e177ba ffafca', '231b31 352437 583440 845044 bd7950 ecb869', '2f0b52 551591 8527d5 b445ff dc82ff f5caff']]
FIXED = {'101627': 10, 'ad38ff': 11, 'ebaeff': 12}
LIGHT = V((-.54, -.46, .77)).normalized()
tone = lambda n: sum(n.dot(LIGHT) > c for c in (-.62, -.19, .21, .57, .89))
def paint(hx, n):  # (row, how far the painted tone sits from the computed one)
    if hx in FIXED: return FIXED[hx], 0
    for i, r in enumerate(ROWS):
        if hx in r: return i, r.index(hx) - tone(n)
    raise SystemExit('unknown pigment ' + hx)
BONES = 'torso head shL shR tree upL upR foL foR haL haR thL thR shinL shinR ftL ftR lev'.split()
def bone(part, c):  # the character's left is Blender's +x (East)
    s = 'L' if c.x > 0 else 'R'
    if part.endswith(('Crown and jaw', 'Crown moor')): return 'head'
    if part.endswith('Wind pine'): return 'tree'
    if part.endswith(('Shoulder escarpment', 'Shoulder moor', 'Standing stones')): return 'sh' + s
    if part.endswith('Upper arm'): return 'up' + s
    if part.endswith(('Monolith bracer', 'Forearm moor')): return 'fo' + s
    if part.endswith('Grounded knuckles'): return 'ha' + s
    if part.endswith('Rear moor'): return 'th' + s
    if part.endswith('Hind leg'): return ('th' if c.z > 1.55 else 'shin' if c.z > .85 else 'ft') + s
    if part.endswith('Levitation'): return 'lev'
    return 'torso'
def islands(me):
    up = list(range(len(me.vertices)))
    def find(i):
        while up[i] != i: up[i] = up[up[i]]; i = up[i]
        return i
    for p in me.polygons:
        a = find(p.vertices[0])
        for i in p.vertices[1:]: up[find(i)] = a
    g = defaultdict(list)
    for p in me.polygons: g[find(p.vertices[0])].append(p)
    return list(g.values())
out = {0: [], 1: []}  # colour faces, ink faces: (bone, [points], row, delta)
stats = Counter()
OCT = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
legs = {}
for o in sorted(bpy.data.objects, key=lambda o: o.name.startswith('Ink')):
    if o.type != 'MESH' or not o.parent: continue
    ink = o.name.startswith('Ink'); part = o.name; me = o.data; M = o.matrix_world
    pts = [M @ v.co for v in me.vertices]; hexes = [s.material.name[-6:] for s in o.material_slots]; big = []; small = []
    for isl in islands(me):
        ids = sorted({i for p in isl for i in p.vertices}); lo = V([min(pts[i][k] for i in ids) for k in range(3)]); hi = V([max(pts[i][k] for i in ids) for k in range(3)]); (big if max(hi - lo) > .5 else small).append((isl, ids, lo, hi))
    trees = [(bone(part, (lo + hi) / 2), BVHTree.FromPolygons(pts, [tuple(p.vertices) for p in isl])) for isl, ids, lo, hi in big] if 'Hind leg' in part else None
    for isl, ids, lo, hi in big + small:
        size = max(hi - lo); mid = (lo + hi) / 2; b = bone(part, mid); ntri = sum(len(p.vertices) - 2 for p in isl)
        if trees and size <= .5: b = min(trees, key=lambda t: (t[1].find_nearest(mid)[3] if t[1].find_nearest(mid)[0] else 9))[0]
        bi = BONES.index(b)
        if ink:
            if size < .42: stats['ink dropped'] += ntri; continue
            for p in isl: out[1].append((bi, [pts[i] for i in p.vertices], 0, 0))
            continue
        if size < .24 and ntri >= 20:  # blossoms and ivy leaves: the same little gem shape with eight faces
            row = Counter(paint(hexes[p.material_index], p.normal)[0] for p in isl).most_common(1)[0][0]; dl = round(sum(paint(hexes[p.material_index], p.normal)[1] for p in isl) / len(isl)); h = (hi - lo) / 2 * 1.08
            q = [mid + V(d) for d in ((h.x, 0, 0), (-h.x, 0, 0), (0, h.y, 0), (0, -h.y, 0), (0, 0, h.z), (0, 0, -h.z))]
            for f in OCT:
                out[0].append((bi, [q[i] for i in f], row, dl))
            stats['small stones simplified'] += ntri - 8; continue
        for p in isl: r, dl = paint(hexes[p.material_index], p.normal); out[0].append((bi, [pts[i] for i in p.vertices], r, dl))
K = 4000  # quarter-millimetre steps
def pack(faces):
    vid = {}; pos = array('h'); vb = bytearray(); idx = array('I'); fr = bytearray()
    for b, P, r, d in faces:
        I = []
        for p in P:
            k = (b, round(-p.x * K / 1.25), round(p.z * K / 1.25), round(p.y * K / 1.25))  # game space: faces -z, right is +x
            if k not in vid: vid[k] = len(vid); pos.extend(k[1:]); vb.append(b)
            I.append(vid[k])
        for j in range(1, len(I) - 1): idx.extend((I[0], I[j], I[j + 1])); fr.append(r << 4 | (d + 6 & 15))
    return pos, vb, idx, fr
blob = b''; head = []
for k in (0, 1):
    pos, vb, idx, fr = pack(out[k]); head += [len(vb), len(fr)]; blob += idx.tobytes() + pos.tobytes() + bytes(vb) + bytes(fr); blob += b'\0' * (-len(blob) % 4)
dst = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'client', 'models', 'golem.bin')
open(dst, 'wb').write(struct.pack('<4I', *head) + blob)
import gzip
print(dict(stats), 'verts/tris colour', head[:2], 'ink', head[2:], 'bytes', len(blob), 'gz', len(gzip.compress(blob)), Counter(BONES[f[0]] for f in out[0]), 'deltas', Counter(f[3] for f in out[0]))
