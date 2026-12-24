// O mar da página: água, céu, o busto e o navio, desenhados num único plano de WebGL.
// A câmera anda para a direita junto com a rolagem. Sem WebGL, fica o degradê do CSS.

const VERTICE = "attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }";

const PIXEL = `
precision highp float;
uniform vec2 tela;
uniform float tempo, camera, noite, horizonte;
uniform vec3 alto, baixo, fundo, sol;
uniform vec4 busto, navio; // x, y da base, largura e altura, em unidades do mundo
uniform float inclina;
uniform sampler2D arteBusto, arteNavio;

const float FOCO = 1.6, OLHO = 1.5, Z_BUSTO = 15., Z_NAVIO = 27.;

float sorte(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(sorte(i), sorte(i + vec2(1, 0)), f.x), mix(sorte(i + vec2(0, 1)), sorte(i + 1.), f.x), f.y);
}
float nuvem(vec2 p) {
  float v = 0., a = .5;
  for (int i = 0; i < 4; i++) { v += a * ruido(p); p = p * 2.1 + 7.3; a *= .5; }
  return v;
}

vec3 ceu(vec3 d) {
  float y = max(d.y, 0.);
  vec3 c = mix(baixo, alto, pow(smoothstep(0., .62, y), .62));
  vec2 q = d.xz / (y + .12);
  float n = nuvem(vec2(q.x * .55 + camera * .035 + tempo * .008, q.y * 1.1));
  c = mix(c, mix(vec3(1.), baixo, .25), smoothstep(.5, .86, n) * smoothstep(.01, .2, y) * (.75 - .62 * noite));
  float luz = max(dot(d, normalize(sol)), 0.);
  c += vec3(.95, .98, 1.) * (pow(luz, 900.) * 1.2 + pow(luz, 40.) * .13) * (1. - .35 * noite);
  if (noite > .02) {
    vec2 g = d.xy / d.z * 46. + vec2(camera * .12, 0.);
    vec2 casa = floor(g);
    float s = sorte(casa);
    vec2 onde = fract(g) - .5 - (vec2(sorte(casa + 3.), sorte(casa + 9.)) - .5) * .7;
    float brilho = step(.86, s) * smoothstep(.11 * (s - .4), 0., length(onde));
    c += brilho * noite * smoothstep(.03, .3, y) * (.65 + .35 * sin(tempo * 1.4 + s * 90.));
  }
  return c;
}

// Altura da água e inclinação. O que é pequeno demais para um pixel some, em vez de cintilar.
vec3 agua(vec2 p, float passo) {
  float k = .55, a = .17, giro = .4;
  vec3 s = vec3(0.);
  for (int i = 0; i < 13; i++) {
    vec2 r = vec2(sin(giro), cos(giro));
    float f = dot(r, p) * k + tempo * sqrt(k) * 1.15;
    float o = exp(sin(f) - 1.), d = o * cos(f);
    float v = a * (1. - smoothstep(.5, 2.4, k * passo));
    s += vec3(o - .37, r * d * k) * v;
    p -= r * d * a * .55;
    giro += 2.4; k *= 1.36; a *= .7;
  }
  return s;
}

vec4 placa(sampler2D arte, vec4 onde, float z, vec3 de, vec3 d, float giro) {
  float s = (z - de.z) / d.z;
  if (s <= 0.) return vec4(0.);
  vec2 p = de.xy + d.xy * s - vec2(onde.x, onde.y);
  p = mat2(cos(giro), -sin(giro), sin(giro), cos(giro)) * p;
  vec2 u = vec2(p.x / onde.z + .5, p.y / onde.w);
  if (u.x < 0. || u.x > 1. || u.y < 0. || u.y > 1.) return vec4(0.);
  return texture2D(arte, vec2(u.x, 1. - u.y));
}

vec3 cena(vec3 de, vec3 d, vec3 c) {
  vec4 n = placa(arteNavio, navio, Z_NAVIO, de, d, inclina);
  n.rgb *= 1. - .5 * noite;
  c = c * (1. - n.a) + n.rgb;
  vec4 b = placa(arteBusto, busto, Z_BUSTO, de, d, 0.);
  return c * (1. - b.a) + b.rgb;
}

void main() {
  vec2 u = gl_FragCoord.xy / tela.y;
  vec3 d = vec3(u.x - .5 * tela.x / tela.y, u.y - horizonte, FOCO);
  vec3 olho = vec3(camera, OLHO, 0.);
  vec3 dn = normalize(d);
  vec3 longe = ceu(dn);
  vec3 c = cena(olho, d, longe);
  if (d.y < -.0015) {
    float t = OLHO / -d.y;
    vec3 o = vec3(0.);
    float passo = 0.;
    for (int i = 0; i < 3; i++) {
      passo = t * t / tela.y * .55;
      o = agua(vec2(camera + d.x * t, FOCO * t), passo);
      t = (OLHO - o.x) / -d.y;
    }
    vec3 p = olho + d * t;
    vec3 n = normalize(vec3(-o.y, 1., -o.z));
    vec3 r = reflect(dn, n);
    r.y = abs(r.y) + .01;
    float espelho = .03 + .97 * pow(1. - max(dot(n, -dn), 0.), 5.);
    vec3 reflexo = ceu(normalize(r));
    reflexo = cena(vec3(p.x, 0., p.z), r, reflexo);
    vec3 a = mix(fundo, mix(fundo, baixo, .42), clamp(o.x * 2.2 + .32, 0., 1.));
    a = mix(a, reflexo, clamp(espelho * .9 + .05, 0., 1.));
    a += vec3(1.) * pow(max(dot(normalize(r), normalize(sol)), 0.), 260.) * (1.1 - .5 * noite);
    a += vec3(1.) * smoothstep(.24, .42, o.x) * .16 * (1. - noite);
    a = mix(a, baixo, smoothstep(12., 130., t * FOCO) * .72);
    // O que está atrás da linha de água fica submerso; o que está na frente, à vista.
    vec4 nv = placa(arteNavio, navio, Z_NAVIO, olho, d, inclina);
    vec4 bt = placa(arteBusto, busto, Z_BUSTO, olho, d, 0.);
    nv.rgb *= 1. - .5 * noite;
    if (p.z > Z_NAVIO) a = a * (1. - nv.a) + nv.rgb;
    if (p.z > Z_BUSTO) a = a * (1. - bt.a) + bt.rgb;
    else a += bt.a * vec3(.75, .87, 1.) * smoothstep(1.6, 0., Z_BUSTO - p.z) * .4;
    c = a;
  }
  gl_FragColor = vec4(c, 1.);
}`;

// O dia da viagem: manhã prateada, meio-dia azul, noite, e a manhã de novo.
const HORAS = [
  { em: 0, alto: [0.45, 0.65, 0.87], baixo: [0.9, 0.94, 0.975], fundo: [0.07, 0.24, 0.46], noite: 0 },
  { em: 0.3, alto: [0.13, 0.42, 0.84], baixo: [0.8, 0.9, 0.98], fundo: [0.02, 0.2, 0.48], noite: 0 },
  { em: 0.56, alto: [0.1, 0.28, 0.6], baixo: [0.66, 0.76, 0.88], fundo: [0.02, 0.13, 0.33], noite: 0.15 },
  { em: 0.82, alto: [0.015, 0.05, 0.14], baixo: [0.17, 0.29, 0.49], fundo: [0.01, 0.045, 0.13], noite: 1 },
  { em: 1, alto: [0.42, 0.62, 0.86], baixo: [0.93, 0.96, 0.985], fundo: [0.06, 0.23, 0.47], noite: 0 },
];
const FOCO = 1.6, OLHO = 1.5, Z_BUSTO = 15, Z_NAVIO = 27;

function hora(quanto) {
  const i = Math.max(1, HORAS.findIndex((h) => h.em >= quanto));
  const a = HORAS[i - 1], b = HORAS[i], t = (quanto - a.em) / (b.em - a.em);
  const entre = (x, y) => x + (y - x) * t;
  const cor = (n) => a[n].map((x, k) => entre(x, b[n][k]));
  return { alto: cor("alto"), baixo: cor("baixo"), fundo: cor("fundo"), noite: entre(a.noite, b.noite) };
}

function programa(gl) {
  const p = gl.createProgram();
  for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, PIXEL]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, texto);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

const carregar = (endereco) => new Promise((sim, nao) => {
  const i = new Image();
  i.onload = () => sim(i);
  i.onerror = () => nao(new Error(`não carregou: ${endereco}`));
  i.src = endereco;
});

/** Liga o mar. `onde()` diz quanto se rolou, em que ponto da viagem se está e o lugar do busto, em
 * pixels. `desistir()` é chamado se a máquina não dá conta nem com a menor nitidez. */
export async function mar(tela, onde, desistir) {
  const gl = tela.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) throw new Error("sem WebGL");
  const p = programa(gl);
  gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(p, "p"), 2, gl.FLOAT, false, 0, 0);
  const u = new Proxy({}, { get: (guarda, n) => (guarda[n] ??= gl.getUniformLocation(p, n)) });

  const artes = await Promise.all(["imagens/busto.webp", "imagens/navio.svg"].map(carregar));
  artes.forEach((arte, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, arte);
    for (const [k, v] of [["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"], ["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"]])
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl[v]);
  });
  gl.uniform1i(u.arteBusto, 0);
  gl.uniform1i(u.arteNavio, 1);

  // Começa nítido e só perde resolução se a placa de vídeo não der conta.
  const cheia = Math.min(devicePixelRatio, 1.5);
  let nitidez = cheia, assentado = false, assentar = 0, lentos = 0, antes = 0, relogio = 12, parado = false, pedido = 0;

  function desenhar(agora) {
    pedido = 0;
    const espera = agora - antes;
    antes = agora;
    if (!parado && espera < 1000) {
      relogio += Math.min(espera, 60) / 1000;
      lentos = espera > 30 ? lentos + 1 : Math.max(0, lentos - 1);
      if (lentos > 12 && nitidez > 0.4) { nitidez *= 0.78; lentos = 0; }
      else if (lentos > 90 && espera > 90) { lentos = 0; desistir(); }
    }
    const l = tela.clientWidth, a = tela.clientHeight;
    const n = assentado ? cheia : nitidez;
    const lp = Math.max(1, Math.round(l * n)), ap = Math.max(1, Math.round(a * n));
    if (tela.width !== lp || tela.height !== ap) { tela.width = lp; tela.height = ap; }
    gl.viewport(0, 0, lp, ap);

    const { rolado, quanto, busto, horizonte } = onde();
    const h = hora(quanto);
    // Nesta profundidade, o mundo anda exatamente junto com o texto da página.
    const camera = (rolado / a) * (Z_BUSTO / FOCO);
    const largura = (busto.largura / a) * (Z_BUSTO / FOCO), altura = (largura * artes[0].height) / artes[0].width;
    const xBusto = ((busto.meio - l / 2) / a) * (Z_BUSTO / FOCO);
    const topo = OLHO + (1 - busto.topo / a - horizonte) * (Z_BUSTO / FOCO);
    const tamanho = Math.min(0.17, (0.24 * l) / a) * (Z_NAVIO / FOCO);
    const xNavio = camera + (((0.535 + 0.4 * quanto) * l - l / 2) / a) * (Z_NAVIO / FOCO);
    const balanco = Math.sin(relogio * 0.9);

    gl.uniform2f(u.tela, lp, ap);
    gl.uniform1f(u.tempo, relogio);
    gl.uniform1f(u.camera, camera);
    gl.uniform1f(u.noite, h.noite);
    gl.uniform1f(u.horizonte, horizonte);
    gl.uniform3fv(u.alto, h.alto);
    gl.uniform3fv(u.baixo, h.baixo);
    gl.uniform3fv(u.fundo, h.fundo);
    gl.uniform3f(u.sol, 0.16, 0.2 + 0.12 * Math.sin(quanto * Math.PI), 1);
    gl.uniform4f(u.busto, xBusto, topo - altura, largura, altura);
    gl.uniform4f(u.navio, xNavio, -0.2 * tamanho + balanco * 0.05, tamanho * 1.09, tamanho);
    gl.uniform1f(u.inclina, Math.sin(relogio * 0.7) * 0.035);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!parado) pedir();
    else if (!assentado && nitidez < cheia) {
      // Parado, dá tempo de desenhar uma vez com toda a nitidez.
      clearTimeout(assentar);
      assentar = setTimeout(() => { assentado = parado; pedir(); }, 200);
    }
    assentado = false;
  }
  const pedir = () => { if (!pedido && !document.hidden) pedido = requestAnimationFrame(desenhar); };

  tela.addEventListener("webglcontextlost", (e) => { e.preventDefault(); parado = true; document.documentElement.classList.add("sem-mar"); });
  document.addEventListener("visibilitychange", pedir);
  addEventListener("resize", pedir);
  pedir();
  return { pedir, parar: (sim) => { parado = sim; pedir(); } };
}
