/* Lecteur glTF 2.0 minimal (.gltf + .bin) : primitives, peau, positions des articulations en pose de liaison. */
import fs from "node:fs";
import path from "node:path";
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TA = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
export function loadGltf(file) {
  const j = JSON.parse(fs.readFileSync(file, "utf8")), dir = path.dirname(file);
  const bufs = j.buffers.map(b => fs.readFileSync(path.join(dir, decodeURIComponent(b.uri))));
  const acc = i => { const a = j.accessors[i], bv = j.bufferViews[a.bufferView], nc = NC[a.type], C = TA[a.componentType], buf = bufs[bv.buffer];
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || nc * C.BYTES_PER_ELEMENT, out = [];
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), rd = { 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }[a.componentType];
    const norm = a.normalized ? { 5121: 255, 5123: 65535, 5120: 127, 5122: 32767 }[a.componentType] : 0;
    for (let k = 0; k < a.count; k++) { const v = []; for (let c = 0; c < nc; c++) { const x = dv[rd](off + k * stride + c * C.BYTES_PER_ELEMENT, true); v.push(norm ? x / norm : x); } out.push(nc === 1 ? v[0] : v); }
    return out; };
  const skin = j.skins && j.skins[0], joints = {};
  if (skin) { const ibm = acc(skin.inverseBindMatrices);
    skin.joints.forEach((n, k) => { const m = ibm[k];   // colonne-majeur ; l'origine de l'os est -R^T t
      const t = [m[12], m[13], m[14]]; joints[j.nodes[n].name] = [-(m[0] * t[0] + m[1] * t[1] + m[2] * t[2]), -(m[4] * t[0] + m[5] * t[1] + m[6] * t[2]), -(m[8] * t[0] + m[9] * t[1] + m[10] * t[2])]; }); }
  const jname = skin ? skin.joints.map(n => j.nodes[n].name) : [];
  const meshes = [];
  j.nodes.forEach(nd => { if (nd.mesh == null) return; const m = j.meshes[nd.mesh];
    m.primitives.forEach(p => { const A = p.attributes, idx = acc(p.indices), faces = []; for (let k = 0; k < idx.length; k += 3) faces.push([idx[k], idx[k + 1], idx[k + 2]]);
      const o = { node: nd.name, mesh: m.name, mat: j.materials[p.material]?.name, pos: acc(A.POSITION), nrm: acc(A.NORMAL), uv: A.TEXCOORD_0 != null ? acc(A.TEXCOORD_0) : null, faces };
      if (nd.translation || nd.rotation || nd.scale) o.xf = { t: nd.translation, r: nd.rotation, s: nd.scale };
      if (A.JOINTS_0 != null) { const ji = acc(A.JOINTS_0), jw = acc(A.WEIGHTS_0); o.wts = ji.map((q, i) => { const M = new Map(); q.forEach((b, c) => { if (jw[i][c] > 0) M.set(jname[b], (M.get(jname[b]) || 0) + jw[i][c]); }); return M; }); }
      meshes.push(o); }); });
  return { json: j, joints, meshes };
}
