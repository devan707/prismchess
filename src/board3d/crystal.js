// crystal.js: frosted crystal. Milky body, clear bright edges, hazy pastel light inside. Used for the white pieces, for shards and for stone that turns to crystal.
import * as THREE from "three";
// the light can be turned with the camera: cosine and sine of the turn, shared by all crystal
export const aim = { value: new THREE.Vector2(1, 0) };
const SUM = `
vec3 pastel(float p){ return vec3(.78) + .20 * cos(6.2832 * (p + vec3(0.0, .33, .67))); }
vec4 crystal(vec3 n, vec3 v, vec3 l, vec3 body, float clear, float glow, float seed){
  float nv = abs(dot(n, v)), f = pow(max(0.0, 1.0 - nv), 2.2); vec3 t = normalize(-v - n * .55);
  vec3 q = pastel(t.x * .42 + t.y * .55 + l.y * .30 + seed);
  float lit = .34 + .42 * max(0.0, dot(n, vec3(-.38, .77, .51))) + .22 * max(0.0, dot(n, vec3(.6, .3, -.74)));
  float band = pow(max(0.0, .5 + .5 * sin(8.0 * dot(t, vec3(.7, .45, .55)) + l.y * 5.0)), 5.0);
  vec3 r = reflect(-v, n), c = mix(body, body * q * 1.25, .75) * lit * mix(.70, 1.2, f) + q * band * .13 * (.35 + body.g) + mix(vec3(1.0), q, .55) * f * .62;
  float s = pow(max(0.0, dot(r, vec3(-.62, .55, .56))), 46.0) * 1.7 + pow(max(0.0, dot(r, vec3(.66, .42, -.62))), 22.0) * .8 + pow(max(0.0, dot(r, vec3(.35, .85, .39))), 70.0) * .9;
  return vec4(c + vec3(s) + mix(q, vec3(1.0), .35) * glow, clamp(mix(clear, 1.0, f) + s + glow * .5, 0.0, 1.0));
}`;
// dissolving: the edge crumbles in small grains instead of a straight line
const FRAY = `float grains(vec3 p){ return fract(sin(dot(floor(p * 34.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`;
export const grains = (x, y, z) => {
  const s =
    Math.sin(
      Math.floor(x * 34) * 12.9898 + Math.floor(y * 34) * 78.233 + Math.floor(z * 34) * 37.719,
    ) * 43758.5453;
  return s - Math.floor(s);
};
// How far a piece bends, and from where. The numbers are uniforms, so that all six kinds share one shader:
// every extra one costs a phone a second or so to prepare.
export const FLEXGL = `uniform vec2 live; uniform vec4 bend;
float liveW(vec3 p){ return smoothstep(bend.x, bend.y, p.y + bend.z * max(0.0, p.x)) * smoothstep(bend.x, bend.x + .14, p.y); }
vec3 liveR(vec3 v, float w){ float a = -live.x * w, b = live.y * w, c = cos(a), s = sin(a), C = cos(b), S = sin(b); float X = v.x * c - v.y * s, Y = v.x * s + v.y * c; return vec3(X * C + v.z * S, Y, v.z * C - X * S); }
vec3 liveP(vec3 p){ vec3 o = vec3(bend.w, bend.x, 0.0); return liveR(p - o, liveW(p)) + o; }`;
export const bendOf = (f) => ({ value: new THREE.Vector4(f.y0, f.y1, f.lead, f.x) });
// cut: show only the part of the piece between these two heights. clear: 1 = solid frosted, lower = see-through.
export function crystalMaterial({
  body = "#aebcbc",
  clear = 1,
  seed = 0,
  facet = 0.55,
  flex = null,
  live = { value: new THREE.Vector2() },
  cut = { value: new THREE.Vector2(-9, 9) },
  fray = { value: 0 },
} = {}) {
  const u = {
    body: { value: new THREE.Color(body) },
    clear: { value: clear },
    glow: { value: 0 },
    fade: { value: 1 },
    tone: { value: 1 },
    seed: { value: seed },
    facet: { value: facet },
    live,
    cut,
    fray,
    aim,
    ...(flex ? { bend: bendOf(flex) } : {}),
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    transparent: clear < 1,
    depthWrite: true,
    side: clear < 1 ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `varying vec3 vN, vW, vL; ${flex ? FLEXGL : ""}
void main(){ vec3 p = position, n = normal; vL = position; ${flex ? "float w = liveW(position); p = liveP(position); n = liveR(normal, w);" : ""}
#ifdef USE_INSTANCING
  mat4 M = modelMatrix * instanceMatrix;
#else
  mat4 M = modelMatrix;
#endif
  vec4 W = M * vec4(p, 1.0); vW = W.xyz; vN = mat3(M) * n; gl_Position = projectionMatrix * viewMatrix * W; }`,
    fragmentShader: `uniform vec3 body; uniform vec2 cut, aim; uniform float clear, glow, fade, tone, seed, facet, fray; ${FRAY} varying vec3 vN, vW, vL; ${SUM}
void main(){ float gr = grains(vL) * fray; if (vL.y < cut.x || vL.y + gr > cut.y) discard; float edge = fray > 0.0 ? smoothstep(cut.y - .10, cut.y, vL.y + gr) : 0.0; vec3 v = isOrthographic ? normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])) : normalize(cameraPosition - vW);
  vec3 n = normalize(vN + vec3(1e-6)); n = normalize(mix(n, floor(n * 2.4 + .5) / 2.4 + n * .02, facet)); if (dot(n, v) < 0.0) n = -n;
  n.xz = vec2(n.x * aim.x - n.z * aim.y, n.x * aim.y + n.z * aim.x); v.xz = vec2(v.x * aim.x - v.z * aim.y, v.x * aim.y + v.z * aim.x);
  vec4 c = crystal(n, v, vL, body, clear, glow + edge * 1.2, seed); gl_FragColor = vec4(c.rgb * tone, c.a * fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  m.userData.crystal = u;
  return m;
}
// The same sum in plain JavaScript, for checking pictures without a graphics card.
const cl = (x) => Math.max(0, x),
  D = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  U = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((x) => x / l);
  };
export function crystalShade(N, v, l, u) {
  let n = U(N);
  const k = u.facet.value;
  n = U(n.map((x) => x * (1 - k) + (Math.floor(x * 2.4 + 0.5) / 2.4 + x * 0.02) * k));
  if (D(n, v) < 0) n = n.map((x) => -x);
  const [ax, ay] = aim.value.toArray(),
    spin = (q) => [q[0] * ax - q[2] * ay, q[1], q[0] * ay + q[2] * ax];
  n = spin(n);
  v = spin(v);
  const b = u.body.value,
    B = [b.r, b.g, b.b],
    glow = u.glow.value,
    clear = u.clear.value;
  const f = (1 - Math.min(1, Math.abs(D(n, v)))) ** 2.2,
    t = U(n.map((x, i) => -v[i] - x * 0.55)),
    p = t[0] * 0.42 + t[1] * 0.55 + l[1] * 0.3 + u.seed.value,
    q = [0, 0.33, 0.67].map((o) => 0.78 + 0.2 * Math.cos(6.2832 * (p + o)));
  const lit = 0.34 + 0.42 * cl(D(n, [-0.38, 0.77, 0.51])) + 0.22 * cl(D(n, [0.6, 0.3, -0.74])),
    band = (0.5 + 0.5 * Math.sin(8 * D(t, [0.7, 0.45, 0.55]) + l[1] * 5)) ** 5,
    dn = 2 * D(n, v),
    r = n.map((x, i) => x * dn - v[i]);
  const s =
    cl(D(r, [-0.62, 0.55, 0.56])) ** 46 * 1.7 +
    cl(D(r, [0.66, 0.42, -0.62])) ** 22 * 0.8 +
    cl(D(r, [0.35, 0.85, 0.39])) ** 70 * 0.9;
  return [0, 1, 2]
    .map(
      (i) =>
        (B[i] * 0.25 + B[i] * q[i] * 1.25 * 0.75) * lit * (0.7 + 0.5 * f) +
        q[i] * band * 0.13 * (0.35 + B[1]) +
        (0.45 + 0.55 * q[i]) * f * 0.62 +
        s +
        (q[i] * 0.65 + 0.35) * glow,
    )
    .map((x) => x * (u.tone?.value ?? 1))
    .concat(Math.min(1, clear + (1 - clear) * f + s + glow * 0.5) * u.fade.value);
}
// Ordinary stone that can be hidden above or below a height, for turning to crystal and for sinking into the board.
export function cutStone(m, cut, fray = { value: 0 }) {
  m.userData.cut = cut;
  m.userData.fray = fray;
  m.customProgramCacheKey = () => "cut";
  m.onBeforeCompile = (q) => {
    q.uniforms.cut = cut;
    q.uniforms.fray = fray;
    q.vertexShader = q.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vH;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvH = position;");
    q.fragmentShader = q.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform vec2 cut; uniform float fray; varying vec3 vH; " + FRAY,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nfloat gr = grains(vH) * fray; if (vH.y < cut.x || vH.y + gr > cut.y) discard;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\nif (fray > 0.0) { float e = smoothstep(cut.y - .10, cut.y, vH.y + gr); totalEmissiveRadiance += e * e * 1.5 * (vec3(.78) + .2 * cos(6.2832 * (vH.y * .8 + vH.x + vec3(0.0, .33, .67)))); }",
      );
  };
  return m;
}
