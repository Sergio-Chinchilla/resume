// Gravat 3D en temps real. Un sol canvas fix darrere de tota la pàgina, amb dues passades:
//   1. el camp de corbes del fons
//   2. un objecte (SDF, raymarching) dibuixat amb línies que segueixen la forma
// Formes (data-forma): 0 cervell, 1 llibre, 2 cervell en llesques, 3 tetera, 4 comandament, 5 birret, 6 sobre.
// Tècniques: 0 gravat, 1 trama de punts, 2 ratllat creuat, 3 corbes de nivell.
(() => {
const COMU = `#version 300 es
precision highp float;
out vec4 cor;
uniform vec2 uRes, uLlum; uniform float uDpr, uColor;
uniform vec3 uFons, uTinta, uAccent;
vec2 pixel(){ return vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr; }
`;

const FONS = COMU + `
uniform float uTemps, uOna, uFosc, uText;   // uText: fins on arriba la columna de text, en px
// Només enters petits: amb fract() de decimals, la GPU arrodoneix diferent a cada cel·la i surten costures
float perm(float x){ return mod((34. * x + 1.) * x, 289.); }
float hash(vec2 p){ p = mod(floor(p + .5), 289.); return perm(perm(p.x) + p.y) / 289.; }
float soroll(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
}
float relleu(vec2 p){
  vec2 q = p * .0028 + vec2(uTemps * .015, uOna * .0011), dl = p - uLlum;
  return (.65*soroll(q) + .35*soroll(q*2.03+7.) + exp(-dot(dl, dl) / 64000.) * .16) * 15.;
}
void main(){
  vec2 p = pixel(), dl = p - uLlum;
  float prop = exp(-dot(dl, dl) / 64000.);
  // Corbes de nivell: el relleu s'aixeca a prop del punter
  // Darrere del text les corbes gairebé desapareixen: llegir va primer
  float calma = mix(.3, 1., smoothstep(uText - 60., uText + 160., p.x));
  float c = relleu(p), g = length(vec2(relleu(p + vec2(1, 0)), relleu(p + vec2(0, 1))) - c);
  float a = (1. - smoothstep(mix(0., .2, uFosc), mix(3.2, 1.2, uFosc), abs(fract(c) - .5) / max(g, .004))) * smoothstep(.002, .012, g);
  cor = vec4(mix(uFons, mix(uTinta, uAccent, clamp(uColor * prop, 0., 1.)), a * calma * mix(.1 + .2 * prop, .13 + .32 * prop, uFosc)), 1.);
}`;

const CAP = COMU + `
uniform vec4 uCaixa;           // centre x, y i mig costat, en px CSS
uniform mat3 uR;               // de vista a objecte
uniform float uBola; uniform int uZero;   // uZero val 0: evita que el compilador desplegui els bucles
uniform float uTecA, uTecB, uTecMix, uPas, uGruix, uFosc;

mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float smin(float a, float b, float k){ float h = max(k - abs(a-b), 0.) / k; return min(a, b) - h*h*k*.25; }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
float elip(vec3 p, vec3 r){ float k0 = length(p/r), k1 = length(p/(r*r)); return k0*(k0-1.)/max(k1, .001); }
float caixa(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.) - r; }
float caps(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p-a, ba = b-a; return length(pa - ba*clamp(dot(pa,ba)/dot(ba,ba), 0., 1.)) - r; }
float cil(vec3 p, float r, float h){ vec2 d = vec2(length(p.xz) - r, abs(p.y) - h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - .015; }

`;
const CERVELL = `float cervell(vec3 p){
  p.y -= .08;
  vec3 q = vec3(abs(p.x), p.yz);
  float d = elip(q - vec3(.31, .06, 0.), vec3(.4, .62, .98));
  d = smin(d, elip(q - vec3(.5, -.22, .12), vec3(.26, .27, .52)), .12);   // lòbul temporal
  d = smax(d, -(p.y + .42), .15);
  vec3 v = p * 8.6 + 1.7 * sin(p.yzx * 4.3 + vec3(0., 1.7, 3.1));
  float g = abs(dot(sin(v), cos(v.yzx)));
  d += .075 * (1. - smoothstep(0., .62, g));                               // solcs
  float c = elip(p - vec3(0., -.42, -.58), vec3(.44, .25, .33)) + .012 * sin(p.y * 52.);
  c = smin(c, caps(p, vec3(0., -.35, -.22), vec3(0., -.98, -.42), .11), .1);
  return min(d, c) * .62;
}
`;
const FORMES = [
CERVELL + `float forma(vec3 p){ return cervell(p); }`,
// llibre
`float forma(vec3 p){
  p.y += .12;
  float x = abs(p.x), h = .2 * sin(2.9 * pow(max(x, .0001), .62));
  float d = max(abs(p.y - h) - .085, max(x - 1.02, abs(p.z) - .74));
  d = min(d, max(abs(p.y - h + .12) - .025, max(x - 1.1, abs(p.z) - .81)));   // coberta
  vec3 q = p - vec3(0., .1, 0.); q.xy = rot(1.05) * q.xy;                      // un full que passa
  q.y -= .16 * sin(q.x * 3.);
  return min(d, max(abs(q.y) - .012, max(abs(q.x - .5) - .5, abs(p.z) - .74))) * .6;
}`,
// cervell en llesques
CERVELL + `float forma(vec3 p){
  float s = .46, i = clamp(floor(p.y / s), -2., 1.), y = p.y - (i + .5) * s;
  return max(cervell(vec3(p.x, i * .27 + y + .2, p.z) * 1.04), abs(y) - .085);
}
`,
// tetera
`float forma(vec3 p){
  p.x += .08;
  float d = elip(p - vec3(0., -.12, 0.), vec3(.72, .56, .72));
  d = smax(d, -(p.y + .55), .08);
  d = smax(d, p.y - .3, .05);
  d = min(d, cil(p + vec3(0., .57, 0.), .42, .03));
  float t = smax(elip(p - vec3(0., .27, 0.), vec3(.47, .22, .47)), -(p.y - .3), .03);
  t = smin(t, length(p - vec3(0., .56, 0.)) - .085, .07);
  d = min(d, t);
  vec3 q = p - vec3(-.74, -.03, 0.); q.x *= .86;                                // nansa
  float n = length(vec2(length(q.xy) - .32, q.z)) - .058;
  d = smin(d, max(n, p.x + .5), .06);
  float b = caps(p, vec3(.55, -.28, 0.), vec3(.86, -.02, 0.), .15);             // broc
  b = smin(b, caps(p, vec3(.86, -.02, 0.), vec3(1.1, .3, 0.), .085), .14);
  b = smax(b, p.y - .31, .02);
  return smin(d, b, .1) * .8;
}
`,
// comandament
`float forma(vec3 p){
  p.z += .12;
  vec3 q = vec3(abs(p.x), p.yz);
  float d = caixa(q, vec3(.78, .17, .4), .16);
  d = smin(d, length((q - vec3(.68, 0., .02)) * vec3(1., 1.5, 1.)) - .42, .14);
  d = smin(d, caps(q, vec3(.78, -.02, .15), vec3(.94, -.14, .82), .2), .2);
  d = min(d, caixa(q - vec3(.66, .08, -.4), vec3(.22, .09, .1), .05));          // gallets
  vec3 s = q - vec3(.33, .22, .3);
  d = smax(d, -(length(s - vec3(0., .06, 0.)) - .19), .03);
  d = min(d, cil(s + vec3(0., .04, 0.), .06, .12));
  d = min(d, cil(s - vec3(0., .1, 0.), .135, .025));                            // palanques
  vec3 c = p - vec3(-.68, .3, -.02);
  d = min(d, min(caixa(c, vec3(.19, .06, .062), .02), caixa(c, vec3(.062, .06, .19), .02)));
  vec3 b = p - vec3(.68, .3, -.02); b.xz = abs(rot(.7854) * b.xz) - .1;
  return min(d, cil(b, .06, .05)) * .75;
}
`,
// birret
`float forma(vec3 p){
  p.y -= .12;
  vec3 q = p; q.xz = rot(.7854) * q.xz;
  float d = caixa(q - vec3(0., .2, 0.), vec3(.88, .035, .88), .015);
  float r = .56 + .05 * (.1 - p.y);
  d = min(d, max(cil(p + vec3(0., .16, 0.), r, .33), -(p.y + .42 + .12 * p.z)));
  d = min(d, elip(p - vec3(0., .25, 0.), vec3(.08, .05, .08)));
  d = min(d, caps(p, vec3(0., .27, 0.), vec3(.86, .25, .36), .02));
  d = min(d, caps(p, vec3(.86, .25, .36), vec3(.88, -.3, .38), .02));
  float b = length(p.xz - vec2(.88, .38));
  return min(d, max(b - .05 - .06 * (-.28 - p.y), abs(p.y + .46) - .2) ) * .8;   // borla
}
`,
// sobre
`float forma(vec3 p){
  float d = caixa(p, vec3(1.05, .68, .09), .03);
  float x = abs(p.x), solapa = abs(p.y - (.66 - .78 * (1.05 - x))) * .79;
  float baix = abs(p.y - (-.66 + .62 * (1.05 - x))) * .85;
  float s = min(solapa, p.y < .66 - .78 * (1.05 - x) ? baix : 1.);
  if (p.z > 0.) d += .035 * (1. - smoothstep(.0, .035, s)) - (p.y > .66 - .78 * (1.05 - x) ? .0 : .012) * -1.;
  return min(d, cil((p - vec3(0., -.1, .1)).xzy, .13, .04)) * .75;               // lacre
}
`];
const COS = `
// Entre forma i forma, l'objecte passa per una esfera
float mapa(vec3 p){ return mix(forma(p), length(p) - .72, uBola); }

// Línies perpendiculars a un eix de l'objecte, amb separació constant en pantalla:
// quan la superfície s'inclina, les línies es dupliquen o es fonen de dues en dues.
float ratlles(vec3 pos, vec3 n, vec3 rd, vec3 eix, float to, float mida){
  float dn = min(dot(rd, n), -.12);
  vec3 dx = uR[0] - rd * dot(uR[0], n) / dn, dy = uR[1] - rd * dot(uR[1], n) / dn;
  float fw = max(length(vec2(dot(dx, eix), dot(dy, eix))) * mida, 1e-5);          // unitats per px
  float l = -log2(fw * uPas), l0 = floor(l), fr = l - l0, k = exp2(l0);
  float c = dot(pos, eix) + 3., sep = uPas * exp2(fr);
  float w = clamp(to, 0., .98) * sep * .5;
  float a = abs(fract(c * k + .5) - .5) / (fw * k), b = abs(fract(c * k * 2. + .5) - .5) / (fw * k * 2.);
  // les línies intermèdies creixen a mesura que hi ha lloc
  float w1 = w * mix(1., .5, fr), w2 = w * .5 * fr;
  float hi = smoothstep(0., .05, to);
  return max(smoothstep(-.6, .6, w1 - a), smoothstep(-.6, .6, w2 - b) * smoothstep(0., .25, fr)) * hi;
}
float tecnica(float k, vec3 pos, vec3 n, vec3 rd, float to, float mida, vec2 px){
  if (k < .5) return ratlles(pos, n, rd, normalize(vec3(.28, 1., .34)), to, mida);
  if (k < 1.5) {
    vec2 q = rot(.52) * px / (uPas * 1.15);
    return smoothstep(-.7, .7, (sqrt(to) * .66 - length(fract(q) - .5)) * uPas * 1.15) * smoothstep(0., .06, to);
  }
  if (k < 2.5) {
    float a = ratlles(pos, n, rd, normalize(vec3(.8, 1., .3)), min(to * 1.1, .55), mida);
    float b = ratlles(pos, n, rd, normalize(vec3(-.8, 1., .45)), clamp((to - .3) * 1.2, 0., .6), mida);
    return max(a, b);
  }
  float dn = min(dot(rd, n), -.12);
  vec3 dx = uR[0] - rd * dot(uR[0], n) / dn, dy = uR[1] - rd * dot(uR[1], n) / dn;
  float fw = max(length(vec2(dx.y, dy.y)) * mida, 1e-4), c = pos.y * 90. / uPas;
  float d = abs(fract(c + .5) - .5) / (fw * 90. / uPas);
  return (1. - smoothstep(.4, 1.5, d)) * (.35 + .65 * to);
}

void main(){
  vec2 px = pixel(), q = (px - uCaixa.xy) / uCaixa.z * vec2(1., -1.) * 1.3;
  float mida = 1.3 / uCaixa.z;                       // unitats d'objecte per px CSS
  if (dot(q, q) > 2.) discard;
  vec3 ro = uR * vec3(q, 2.2), rd = -uR[2];
  float t = .6, d = 1., prop = 1e3;
  for (int i = uZero; i < 84; i++) {
    d = mapa(ro + rd * t);
    prop = min(prop, d);
    if (d < .0016 || t > 3.9) break;
    t += d;
  }
  if (d > .006) {                                     // fora: només el contorn
    float a = 1. - smoothstep(.5, 1.8, prop / mida * 1.4);
    if (a < .01) discard;
    cor = vec4(uTinta, 1.) * a * .9 * min(uGruix * 1.5, 1.);
    return;
  }
  vec3 pos = ro + rd * t, n = vec3(0.), nb = vec3(0.);
  // Normal fina (0-3), normal ampla (4-7) i oclusió (8) amb una sola crida a mapa: compila molt més ràpid
  float ao = 0.;
  for (int i = uZero; i < 9; i++) {
    int k = i & 3;
    vec3 e = k == 0 ? vec3(1, -1, -1) : k == 1 ? vec3(-1, -1, 1) : k == 2 ? vec3(-1, 1, -1) : vec3(1);
    if (i == 8) { n = normalize(n + 1e-9); nb = normalize(nb + 1e-9); e = n; }
    float m = mapa(pos + e * (i < 4 ? .004 : i < 8 ? .022 : .11));
    if (i < 4) n += e * m; else if (i < 8) nb += e * m; else ao = clamp(m / .075, 0., 1.);
  }
  vec3 nv = n * uR;
  vec3 l = normalize(vec3((uLlum - uCaixa.xy) / uCaixa.z * vec2(1., -1.) * .8, 1.05));
  float dif = max(dot(nv, l), 0.);
  float vora = pow(1. - max(nv.z, 0.), 3.);
  float llum = (.1 + .82 * dif * dif + .22 * vora) * mix(.3, 1., ao);
  float to = clamp((uFosc > .5 ? llum : .7 - llum * .72) * uGruix, 0.03, .93);
  float a = tecnica(uTecA, pos, n, rd, to, mida, px);
  if (uTecMix > .001) a = mix(a, tecnica(uTecB, pos, n, rd, to, mida, px), uTecMix);
  // Arestes: on la normal canvia de cop
  float ar = smoothstep(.25, .7, length(n - nb));
  a = max(a, ar * .75 * min(uGruix, 1.));
  float brill = pow(dif, 5.) * .95 + vora * dif;
  vec3 tinta = mix(uTinta, uAccent, clamp(uColor * smoothstep(.35, .95, brill), 0., 1.));
  cor = vec4(mix(uFons, tinta, max(a, to * to * .16)), 1.);
}`;
const VERT = '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }';

// Punt de vista de cada forma: gir i inclinació
const VISTA = [[2.15, .22], [.35, .72], [2.2, .36], [.3, .34], [.3, .85], [.25, .42], [-.4, .12]];
const hex = c => [1, 3, 5].map(i => parseInt(c.trim().slice(i, i + 2), 16) / 255);
const lim = (x, a, b) => Math.min(b, Math.max(a, x));
const suau = x => x * x * (3 - 2 * x);

// objectes(): llista de { x, y, r, forma } visibles. Sense `forma`, s'usa la de la secció activa.
window.iniciaGravat = (canvas, { objectes, agafa, fiText, reduit }) => {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // Compila sense bloquejar la pàgina: es demana l'estat només quan el navegador diu que ha acabat
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  const programa = async frag => {
    const pr = gl.createProgram();
    const os = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].map(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); return o; });
    gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    do await new Promise(r => setTimeout(r, 30)); while (ext && !gl.isContextLost() && !gl.getProgramParameter(pr, ext.COMPLETION_STATUS_KHR));
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(os.map(o => gl.getShaderInfoLog(o)).join(), gl.getProgramInfoLog(pr)); return null; }
    const u = { pr };
    for (let i = 0, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(pr, i).name; u[k] = gl.getUniformLocation(pr, k); }
    return u;
  };
  let F = null; const O = FORMES.map(() => null);
  const carrega = async () => {
    F = await programa(FONS); colors();
    const falten = FORMES.map((_, i) => i);
    while (falten.length && viu) { // primer la forma que es veu, després la resta
      const i = falten.splice(Math.max(falten.indexOf(est.forma), 0), 1)[0];
      O[i] = await programa(CAP + FORMES[i] + COS); colors();
    }
  };
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const est = { tecnica: 0, densitat: 50, gruix: 50, color: 60, quiet: reduit, fosc: true, forma: 0 };
  const viu3 = { densitat: 50, gruix: 50, color: 60 }; // valors que es dibuixen: persegueixen els d'est
  let W, H, dpr, t = 0, abans = performance.now(), demanat = false, viu = true, punter = null, ona = 0, bola = reduit ? 0 : 1, entrada = reduit ? 1 : 0;
  let qualitat = 1, lents = 0, llum = null, fA = -1, fB = -1, fM = 0, tA = 0, tB = 0, tM = 0;
  let gir = 0, inc = 0, vGir = 0, agafat = null, vista = [...VISTA[0]];

  const demana = () => { if (viu && !demanat && !document.hidden) { demanat = true; requestAnimationFrame(pinta); } };
  const mida = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, W > 1800 ? 1.25 : 1.75) * qualitat;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    demana();
  };
  const colors = () => {
    const s = getComputedStyle(document.documentElement);
    for (const u of [F, ...O].filter(Boolean)) {
      gl.useProgram(u.pr);
      gl.uniform3fv(u.uFons, hex(s.getPropertyValue('--fons')));
      gl.uniform3fv(u.uTinta, hex(s.getPropertyValue('--gravat')));
      gl.uniform3fv(u.uAccent, hex(s.getPropertyValue('--taronja')));
    }
    demana();
  };

  function pinta(ara) {
    demanat = false;
    if (!F) return;
    const dt = lim((ara - abans) / 1000, 0, .05); abans = ara;
    if (!est.quiet) t += dt;
    // Si l'equip no arriba a uns 40 fps, baixa la resolució del canvas
    if (qualitat > .5) { lents = dt > .025 ? lents + 1 : Math.max(0, lents - 1); if (lents > 45) { lents = 0; qualitat *= .8; mida(); } }
    const pas = est.quiet ? 1 : dt;
    if (fA >= 0 || O[0]) entrada = Math.min(1, entrada + pas * .8);

    let canvia = false;
    for (const c in viu3) { viu3[c] += (est[c] - viu3[c]) * (reduit ? 1 : 1 - Math.exp(-dt * 6)); if (Math.abs(est[c] - viu3[c]) > .3) canvia = true; }

    // Transicions de forma i de tècnica
    if (fA < 0 && O[est.forma]) fA = est.forma;
    if (fA >= 0 && fM === 0 && est.forma !== fA && O[est.forma]) { fB = est.forma; fM = .001; }
    if (fM > 0) { fM += pas * 1.6; if (fM >= .5 && fA !== fB) fA = fB; if (fM >= 1) fM = 0; }
    if (fA >= 0 && bola > 0) bola = Math.max(0, bola - pas * 1.1);
    if (tM === 0 && est.tecnica !== tA) { tB = est.tecnica; tM = .001; }
    if (tM > 0) { tM += pas * 3; if (tM >= 1) { tA = tB; tM = 0; } }

    // Arrossegar gira l'objecte; en deixar-lo anar, llisca i torna al seu lloc
    // En pausa es queda quiet on és
    if (est.quiet) vGir = 0;
    else if (!agafat) { gir += vGir * dt; vGir *= Math.exp(-dt * 2.5); if (Math.abs(vGir) < .4) gir *= Math.exp(-dt * 1.6); inc *= Math.exp(-dt * 2); }

    const objs = objectes().filter(o => o.y + o.r > 0 && o.y - o.r < H);
    const p = objs[0];
    const d = punter || (p ? { x: p.x + p.r * .95 * Math.cos(t * .4 + 3.9), y: p.y - p.r * .75 + p.r * .35 * Math.sin(t * .4) } : { x: W * .7, y: H * .4 });
    if (!llum) llum = { ...d };
    const k = reduit ? 1 : 1 - Math.exp(-dt * 7), ond = reduit ? 0 : scrollY;
    llum.x += (d.x - llum.x) * k; llum.y += (d.y - llum.y) * k; ona += (ond - ona) * k;

    const comu = u => { gl.useProgram(u.pr); gl.uniform2f(u.uRes, W, canvas.height / dpr); gl.uniform1f(u.uDpr, dpr); gl.uniform2f(u.uLlum, llum.x, llum.y); gl.uniform1f(u.uColor, viu3.color / 60); };
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
    comu(F); gl.uniform1f(F.uTemps, t); gl.uniform1f(F.uOna, ona); gl.uniform1f(F.uFosc, est.fosc ? 1 : 0); gl.uniform1f(F.uText, fiText());
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND); gl.enable(gl.SCISSOR_TEST);
    for (const o of objs) {
      const a = o.forma ?? fA, U = O[a]; if (!U) continue;
      comu(U);
      gl.uniform1f(U.uTecA, tA); gl.uniform1f(U.uTecB, tB); gl.uniform1f(U.uTecMix, suau(tM));
      gl.uniform1f(U.uGruix, (.5 + viu3.gruix * .011) * suau(entrada)); gl.uniform1f(U.uFosc, est.fosc ? 1 : 0);
      // La bola creix fins a mitja transició i desapareix; mentrestant, l'objecte fa un gir
      const m = o.forma === undefined && fM > 0 ? fM : 0, v = VISTA[a];
      const y = v[0] + gir + (m < .5 ? m * m * 4 : -((1 - m) ** 2) * 4) * 1.6 + .38 * Math.sin(t * .4), x = lim(v[1] + inc + .06 * Math.sin(t * .53), -1.3, 1.4);
      const cy = Math.cos(y), sy = Math.sin(y), ca = Math.cos(x), sa = Math.sin(x);
      gl.uniformMatrix3fv(U.uR, false, [cy, 0, sy, sa * sy, ca, -sa * cy, -ca * sy, sa, ca * cy]);
      gl.uniform4f(U.uCaixa, o.x, o.y, o.r, 0);
      gl.uniform1f(U.uBola, Math.max(suau(bola), suau(1 - Math.abs(m * 2 - 1)) * (m > 0)));
      gl.uniform1f(U.uPas, (8.2 - viu3.densitat * .062) * lim(o.r / 260, .62, 1.25));
      const R = o.r * 1.09;
      gl.scissor(Math.floor((o.x - R) * dpr), Math.floor(canvas.height - (o.y + R) * dpr), Math.ceil(R * 2 * dpr), Math.ceil(R * 2 * dpr));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const mou = Math.abs(d.x - llum.x) + Math.abs(d.y - llum.y) > .5 || Math.abs(ond - ona) > .5 || agafat;
    if (!est.quiet || mou || canvia || fM > 0 || tM > 0 || entrada < 1 || (est.forma !== fA && O[est.forma]) || bola > 0 && fA >= 0 || est.tecnica !== tA) demana();
  }

  canvas.addEventListener('webglcontextlost', () => { viu = false; });
  addEventListener('resize', mida);
  addEventListener('scroll', demana, { passive: true });
  addEventListener('pointermove', e => {
    punter = { x: e.clientX, y: e.clientY };
    if (agafat) {
      const dx = (e.clientX - agafat.x) * .009, ds = Math.max(e.timeStamp - agafat.t, 1) / 1000;
      gir += dx; inc = lim(inc + (e.clientY - agafat.y) * .006, -.9, .9); vGir = lim(dx / ds, -9, 9);
      agafat = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    }
    demana();
  }, { passive: true });
  agafa.addEventListener('pointerdown', e => { agafa.setPointerCapture(e.pointerId); agafat = { x: e.clientX, y: e.clientY, t: e.timeStamp }; vGir = 0; });
  const deixa = e => {
    if (agafat && (reduit || e.timeStamp - agafat.t > 80)) vGir = 0;
    agafat = null; if (e.pointerType !== 'mouse') punter = null;
    // Torna al gir equivalent més proper, sense desfer voltes senceres
    gir = ((gir + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    demana();
  };
  addEventListener('pointerup', deixa); addEventListener('pointercancel', deixa);
  document.documentElement.addEventListener('pointerleave', () => { punter = null; demana(); });
  document.addEventListener('visibilitychange', () => { abans = performance.now(); demana(); });
  mida(); carrega();
  return { posa(o) { Object.assign(est, o); if ('fosc' in o) colors(); demana(); }, empeny(v) { vGir = v; demana(); } };
};
})();
