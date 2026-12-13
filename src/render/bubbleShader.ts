/**
 * Letter-bubble soap film, ported from CVC Space Battle's Bubble.ts (which was
 * itself ported from Bubble CVC, where it was tuned by eye).
 *
 * The three.js version shaded a real sphere mesh. Here each bubble is a flat
 * quad, so the sphere normal is rebuilt per pixel: N = (x, y, sqrt(1-x²-y²)).
 * Everything else is kept:
 *  ⭐ Fresnel F0 = 0.065 is what makes it read as soap. Colour AND alpha are
 *    Fresnel-gated, which also keeps the middle clear for the letter.
 *  ⭐ Colour comes from three wavelengths through the thin-film equation.
 *  ⛔ max(0, x) before every pow(): GLSL pow with a negative base is undefined.
 *
 * Changes for daylight: the environment term reflects sky/grass instead of
 * space, and a soft dyed interior (uBody) gives the bubble a colourful middle,
 * since there is no dark backdrop to make the rim glow carry it.
 *
 * uSpin rotates only the FILM pattern, so a rolling bubble visibly rolls
 * while its letter stays upright (a rolled b is a d).
 *
 * Output is premultiplied alpha, matching Phaser's NORMAL blend.
 */
export const BUBBLE_FRAG = /* glsl */ `
precision mediump float;
uniform vec2 resolution;
uniform float time;
uniform float uSeed;
uniform float uSpin;
uniform float uPop;
uniform float uFlash;
uniform float uDye;
uniform float uBody;
uniform float uDim;
uniform vec3 uTint;
varying vec2 fragCoord;
varying vec2 outTexCoord;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
vec3 thinFilm(float d, float cosT) {
  float opd = 2.0 * 1.33 * d * cosT;
  vec3 phase = 6.28318 * opd / vec3(680.0, 545.0, 445.0);
  return 0.5 + 0.5 * cos(phase);
}

void main() {
  vec2 p = (outTexCoord * 2.0 - 1.0) * 1.04;
  float r = length(p);
  float edgeAA = 1.0 - smoothstep(1.0 - 2.5 / resolution.x, 1.0, r);
  if (edgeAA <= 0.0) { gl_FragColor = vec4(0.0); return; }
  float z = sqrt(max(0.0, 1.0 - min(r * r, 1.0)));
  vec3 N = vec3(p, z);
  vec3 V = vec3(0.0, 0.0, 1.0);
  float cosT = clamp(z, 0.0, 1.0);
  float fres = 0.065 + 0.935 * pow(max(0.0, 1.0 - cosT), 3.0);

  float t = time + uSeed;
  float cs = cos(uSpin), sn = sin(uSpin);
  vec3 P = vec3(cs * p.x - sn * p.y, sn * p.x + cs * p.y, z);

  // Film drains toward the bottom (gravity), so 'drain' uses the unrotated y.
  float drain = 0.5 - p.y * 0.5;
  float flow  = noise(vec2(P.x * 2.1 + t * 0.09, P.y * 2.4 - t * 0.13));
  float flow2 = noise(vec2(P.z * 3.4 - t * 0.06, P.y * 3.0 + t * 0.1));
  float d = 180.0 + drain * 560.0 + flow * 330.0 + flow2 * 190.0;
  vec3 film = thinFilm(d, cosT);
  film = mix(vec3(dot(film, vec3(0.33))), film, 1.35);
  vec3 col = film * fres * 2.6;

  // Daylight environment: bright sky above, warm meadow below.
  vec3 R = reflect(-V, N);
  col += mix(vec3(0.30, 0.42, 0.18), vec3(0.80, 0.92, 1.0), smoothstep(-0.7, 0.9, R.y)) * fres * 0.45;

  vec3 L1 = normalize(vec3(-0.45, 0.78, 0.55));
  float spec1 = pow(max(dot(N, normalize(L1 + V)), 0.0), 64.0);
  vec3 L2 = normalize(vec3(0.62, -0.35, 0.72));
  float spec2 = pow(max(dot(N, normalize(L2 + V)), 0.0), 380.0);
  col += vec3(1.0, 0.98, 0.95) * spec1 * 0.75 + vec3(1.0) * spec2 * 1.2;

  float rim = pow(max(0.0, 1.0 - cosT), 4.2);
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  vec3 dyed = mix(col, vec3(lum), 0.3) * uTint * 2.4;
  col = mix(col, dyed, uDye);
  col += mix(vec3(0.85, 0.95, 1.0), uTint, 0.7) * rim * 1.2;

  // Dyed interior: deeper toward the edge, lighter in the middle where the letter sits.
  float bodyA = uBody * (0.55 + 0.45 * (1.0 - cosT));
  vec3 bodyC = mix(uTint, vec3(1.0), 0.18 * cosT) * (0.82 + 0.25 * (1.0 - cosT));

  float alpha = fres * 0.7 + rim * 0.55 + spec1 * 0.5 + spec2 * 0.85 + 0.03;
  col += vec3(1.0) * uFlash * (0.4 + rim);
  alpha += uFlash * 0.3;

  // Composite film over the interior (both straight alpha) -> premultiplied.
  alpha = clamp(alpha, 0.0, 1.0);
  vec3 pm = col * alpha + bodyC * bodyA * (1.0 - alpha);
  float a = alpha + bodyA * (1.0 - alpha);

  if (uPop > 0.0) {
    float tear = noise(vec2(P.x * 3.6, P.y * 3.6 + P.z * 2.2));
    float tear2 = noise(vec2(P.z * 5.1 + 3.0, P.x * 4.4 - 2.0));
    float thin = tear * 0.65 + tear2 * 0.35 + drain * 0.22;
    float hole = smoothstep(uPop * 1.25 - 0.22, uPop * 1.25 + 0.04, thin);
    float edge = exp(-pow((thin - uPop * 1.25) * 9.0, 2.0)) * (1.0 - uPop);
    pm = pm * hole + mix(vec3(0.9, 0.98, 1.0), film, 0.6) * edge * 0.9;
    a = a * hole + edge * 0.6;
  }
  float dim = 1.0 - uDim * 0.6;
  gl_FragColor = vec4(pm * dim, clamp(a, 0.0, 1.0) * mix(1.0, 0.7, uDim)) * edgeAA;
}
`;
