// crystal.js: frosted crystal. Milky body, clear bright edges, hazy pastel light inside. Used for the white pieces, for shards and for stone that turns to crystal.
import * as THREE from "three";
// the light can be turned with the camera: cosine and sine of the turn, shared by all crystal
export const aim = { value: new THREE.Vector2(1, 0) };
// line: 1 for a whole piece, whose outline and grooves are drawn darker so that it can be read from afar,
// 0 for shards and panes, whose edges catch the light. open: how much sky a spot sees. up: from 0 at the foot to 1 at the top. sun: 0 in a shadow.
const SUM = `
vec3 pastel(float p){ return vec3(.78) + .20 * cos(6.2832 * (p + vec3(0.0, .33, .67))); }
vec4 crystal(vec3 n, vec3 v, vec3 l, vec3 body, float clear, float glow, float seed, float line, float open, float up, float sun){
  float nv = abs(dot(n, v)), f = pow(max(0.0, 1.0 - nv), 2.2); vec3 t = normalize(-v - n * .55);
  vec3 q = pastel(t.x * .42 + t.y * .55 + l.y * .30 + seed);
  float lit = .34 + .42 * max(0.0, dot(n, vec3(-.38, .77, .51))) + .22 * max(0.0, dot(n, vec3(.6, .3, -.74)));
  float band = pow(max(0.0, .5 + .5 * sin(8.0 * dot(t, vec3(.7, .45, .55)) + l.y * 5.0)), 5.0);
  vec3 r = reflect(-v, n), c = mix(body, body * q * 1.25, .75) * lit * mix(.70, 1.2, f) + q * band * .13 * (.35 + body.g) + mix(vec3(1.0), q, .55) * f * .62;
  float s = pow(max(0.0, dot(r, vec3(-.62, .55, .56))), 46.0) * 1.7 + pow(max(0.0, dot(r, vec3(.66, .42, -.62))), 22.0) * .8 + pow(max(0.0, dot(r, vec3(.35, .85, .39))), 70.0) * .9;
  if (line > 0.0) {
    // A whole piece. Its head tells which piece it is, so that is the clean, bright part, and the foot is smoky.
    // Creases and the outline are drawn in gray-blue shade. The light bands inside stay faint, most of all on the head.
    float key = max(0.0, dot(n, vec3(-.387, .774, .506))), side = max(0.0, dot(n, vec3(.6, .3, -.74)));
    float day = .25 + .84 * key * (.25 + .75 * sun) + .16 * side;
    float bend = .5 + .5 * sin(4.6 * t.x - 6.4 * t.y + 3.0 * t.z + l.y * 4.6 + seed * 6.0), head = smoothstep(.34, .70, up);
    vec3 tint = mix(vec3(1.0), (q - .58) * 2.5, mix(.30, .10, head));
    vec3 ice = mix(vec3(.13,.165,.215), vec3(.80,.84,.89), smoothstep(.12, .64, up)) * tint * day * mix(1.0, mix(.55, 1.30, smoothstep(.04, .86, bend)), mix(.55, .16, head));
    float rim = smoothstep(.02, .48, nv), deep = smoothstep(.40, .94, open);
    ice *= mix(vec3(.13, .16, .21), vec3(1.0), rim) * mix(vec3(.09,.12,.17), vec3(1.0), deep);
    c = mix(c, ice, line); s *= mix(1.0, .50 * deep * (.35 + .65 * sun) * mix(.8, 1.0, head), line);
  }
  return vec4(c + vec3(s) + mix(q, vec3(1.0), .35) * glow, clamp(mix(clear, 1.0, f) + s + glow * .5, 0.0, 1.0));
}`;
// dissolving: the edge crumbles in small grains instead of a straight line
const FRAY = `float grains(vec3 p){ return fract(sin(dot(floor(p * 34.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`;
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
  facet = clear < 1 ? 0.55 : 0.12,
  flex = null,
  live = { value: new THREE.Vector2() },
  cut = { value: new THREE.Vector2(-9, 9) },
  fray = { value: 0 },
} = {}) {
  const solid = clear === 1;
  const u = {
    ...(solid ? THREE.UniformsUtils.clone(THREE.UniformsLib.lights) : {}),
    line: { value: solid ? 1 : 0 },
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
    lights: solid,
    transparent: clear < 1,
    depthWrite: true,
    side: clear < 1 ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: `${solid ? "#include <common>\n#include <shadowmap_pars_vertex>\nattribute vec2 open;" : ""} varying vec3 vN, vW, vL; varying vec2 vO; ${flex ? FLEXGL : ""}
void main(){ vO = ${solid ? "open" : "vec2(1.0)"}; vec3 p = position, n = normal; vL = position; ${flex ? "float w = liveW(position); p = liveP(position); n = liveR(normal, w);" : ""}
#ifdef USE_INSTANCING
  mat4 M = modelMatrix * instanceMatrix;
#else
  mat4 M = modelMatrix;
#endif
  vec4 W = M * vec4(p, 1.0); vW = W.xyz; vN = mat3(M) * n; gl_Position = projectionMatrix * viewMatrix * W;
${solid ? "vec4 worldPosition = W; vec3 transformedNormal = mat3(viewMatrix) * vN;\n#include <shadowmap_vertex>\n" : ""} }`,
    fragmentShader: `${solid ? "#include <common>\n#include <packing>\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n" : ""}
uniform float line; varying vec2 vO; uniform vec3 body; uniform vec2 cut, aim; uniform float clear, glow, fade, tone, seed, facet, fray; ${FRAY} varying vec3 vN, vW, vL; ${SUM}
void main(){ float gr = grains(vL) * fray; if (vL.y < cut.x || vL.y + gr > cut.y) discard; float edge = fray > 0.0 ? smoothstep(cut.y - .10, cut.y, vL.y + gr) : 0.0; vec3 v = isOrthographic ? normalize(vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])) : normalize(cameraPosition - vW);
  vec3 n = normalize(vN + vec3(1e-6)); n = normalize(mix(n, floor(n * 2.4 + .5) / 2.4 + n * .02, facet)); if (dot(n, v) < 0.0) n = -n;
  n.xz = vec2(n.x * aim.x - n.z * aim.y, n.x * aim.y + n.z * aim.x); v.xz = vec2(v.x * aim.x - v.z * aim.y, v.x * aim.y + v.z * aim.x);
  vec4 c = crystal(n, v, vL, body, clear, glow + edge * 1.2, seed, line, vO.x, vO.y, ${solid ? "getShadowMask()" : "1.0"}); gl_FragColor = vec4(c.rgb * tone, c.a * fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  m.userData.crystal = u;
  return m;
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
