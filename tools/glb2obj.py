#!/usr/bin/env python3
"""Convert a textured GLB (e.g. from TRELLIS) to a ZIP with OBJ + MTL + texture, ready for Mixamo.
Usage: python3 -I tools/glb2obj.py input.glb output.zip [height_cm]
Applies node transforms, flips UVs to OBJ convention, centres the model on the ground and scales it to height_cm (default 170)."""
import json, struct, sys, zipfile, io, math

def mat_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]

def node_matrix(n):
    if 'matrix' in n:
        m = n['matrix']; return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = n.get('translation', [0, 0, 0]); x, y, z, w = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1])
    R = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[R[r][c] * s[c] for c in range(3)] + [t[r]] for r in range(3)] + [[0, 0, 0, 1]]

def main(src, dst, height=170.0):
    b = open(src, 'rb').read()
    if b[:4] != b'glTF': sys.exit('not a GLB file')
    jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl])
    bin_off = 20 + jl + 8; binb = b[bin_off:bin_off + struct.unpack('<I', b[20 + jl:24 + jl])[0]]
    def acc(i):
        a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
        n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
        fmt = {5126: 'f', 5125: 'I', 5123: 'H', 5121: 'B'}[a['componentType']]; size = struct.calcsize(fmt)
        stride = bv.get('byteStride', size * n); start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        return [struct.unpack_from('<' + fmt * n, binb, start + k * stride) for k in range(a['count'])]
    # walk the node tree, collecting world matrices of mesh nodes
    meshes = []
    def walk(ni, M):
        n = j['nodes'][ni]; W = mat_mul(M, node_matrix(n))
        if 'mesh' in n: meshes.append((n['mesh'], W))
        for c in n.get('children', []): walk(c, W)
    I4 = [[1 if r == c else 0 for c in range(4)] for r in range(4)]
    for root in j['scenes'][j.get('scene', 0)]['nodes']: walk(root, I4)
    V, T, F = [], [], []
    for mi, W in meshes:
        for p in j['meshes'][mi]['primitives']:
            base = len(V)
            for (x, y, z) in acc(p['attributes']['POSITION']):
                V.append(tuple(W[r][0] * x + W[r][1] * y + W[r][2] * z + W[r][3] for r in range(3)))
            uv = acc(p['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in p['attributes'] else [(0, 0)] * (len(V) - base)
            T.extend((u, 1 - v) for (u, v) in uv)
            idx = [i[0] for i in acc(p['indices'])] if 'indices' in p else list(range(len(V) - base))
            F.extend((base + idx[k], base + idx[k + 1], base + idx[k + 2]) for k in range(0, len(idx), 3))
    ys = [v[1] for v in V]; s = height / (max(ys) - min(ys)); cx = sum(v[0] for v in V) / len(V); cz = sum(v[2] for v in V) / len(V); y0 = min(ys)
    obj = io.StringIO(); obj.write('mtllib model.mtl\nusemtl skin\n')
    for x, y, z in V: obj.write(f'v {(x - cx) * s:.4f} {(y - y0) * s:.4f} {(z - cz) * s:.4f}\n')
    for u, v in T: obj.write(f'vt {u:.6f} {v:.6f}\n')
    for a, b2, c in F: obj.write(f'f {a + 1}/{a + 1} {b2 + 1}/{b2 + 1} {c + 1}/{c + 1}\n')
    img = j['images'][0]; bv = j['bufferViews'][img['bufferView']]; png = binb[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
    ext = 'jpg' if img.get('mimeType') == 'image/jpeg' else 'png'
    with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('model.obj', obj.getvalue()); z.writestr('model.mtl', f'newmtl skin\nKd 1 1 1\nmap_Kd texture.{ext}\n'); z.writestr(f'texture.{ext}', png)
    print(f'{len(V)} vertices, {len(F)} triangles, scaled to {height} cm -> {dst}')

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], float(sys.argv[3]) if len(sys.argv) > 3 else 170.0)
