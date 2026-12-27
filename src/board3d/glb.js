// glb.js: reads the simple one-part models that convert.py writes. onBytes(n) reports download progress.
import * as THREE from "three";
export async function loadGLB(url, onBytes = () => {}) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(url + " " + res.status);
  const got = [];
  let n = 0;
  if (res.body?.getReader) {
    const r = res.body.getReader();
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      got.push(value);
      n += value.length;
      onBytes(value.length);
    }
  } else {
    const b = new Uint8Array(await res.arrayBuffer());
    got.push(b);
    n = b.length;
    onBytes(n);
  }
  const all = new Uint8Array(n);
  let at = 0;
  for (const c of got) {
    all.set(c, at);
    at += c.length;
  }
  const head = new DataView(all.buffer).getUint32(12, true),
    j = JSON.parse(new TextDecoder().decode(all.subarray(20, 20 + head))),
    bin = 28 + head,
    pr = j.meshes[0].primitives[0],
    m = j.materials[pr.material],
    pbr = m.pbrMetallicRoughness;
  const part = (i, T, k, from = 0) => {
    const a = j.accessors[i],
      v = j.bufferViews[a.bufferView],
      o = bin + (v.byteOffset || 0) + (a.byteOffset || 0);
    if (!a.normalized)
      return new THREE.BufferAttribute(
        new T(all.buffer.slice(o, o + a.count * k * T.BYTES_PER_ELEMENT)),
        k,
      );
    const s = a.componentType === 5122,
      w = (v.byteStride || k * 2) / 2,
      src = new (s ? Int16Array : Uint16Array)(all.buffer.slice(o, o + a.count * w * 2)),
      out = new T(a.count * k),
      top = s ? 32767 : 65535; // packed by pack.py: unpack to plain numbers
    for (let i = 0; i < a.count; i++)
      for (let q = 0; q < k; q++) out[i * k + q] = src[i * w + q + from] / top;
    return new THREE.BufferAttribute(out, k);
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", part(pr.attributes.POSITION, Float32Array, 3));
  geo.setAttribute("normal", part(pr.attributes.NORMAL, Float32Array, 3));
  // how open the sky is over each corner, 0 in a deep groove. It travels in the spare fourth number of a normal
  geo.setAttribute("open", part(pr.attributes.NORMAL, Float32Array, 1, 3));
  geo.setAttribute("uv", part(pr.attributes.TEXCOORD_0, Float32Array, 2));
  geo.setIndex(
    part(pr.indices, j.accessors[pr.indices].componentType === 5123 ? Uint16Array : Uint32Array, 1),
  );
  const tex = async (ref, color) => {
    if (!ref) return null;
    const im = j.images[j.textures[ref.index].source],
      v = j.bufferViews[im.bufferView],
      o = bin + (v.byteOffset || 0),
      bmp = await createImageBitmap(
        new Blob([all.subarray(o, o + v.byteLength)], { type: im.mimeType }),
      ),
      t = new THREE.Texture(bmp);
    t.flipY = false;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  const [map, normalMap, roughnessMap] = await Promise.all([
    tex(pbr.baseColorTexture, 1),
    tex(m.normalTexture),
    tex(pbr.metallicRoughnessTexture),
  ]);
  return {
    geo,
    mat: new THREE.MeshStandardMaterial({
      map,
      normalMap,
      roughnessMap,
      metalness: 0,
      roughness: 1,
    }),
  };
}
