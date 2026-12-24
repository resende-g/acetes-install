import { mar } from "./mar.js";

const de = (id) => document.getElementById(id);
const viagem = de("viagem"), busto = de("busto"), pausa = de("pausa");
const secoes = [...viagem.children], elos = [...document.querySelectorAll(".rota a")];
const calmo = matchMedia("(prefers-reduced-motion: reduce)");
const limite = () => viagem.scrollWidth - viagem.clientWidth;

// ---- Navegar: qualquer rolagem leva para a direita ----
let destino = 0, rumo = 0;

function andar() {
  const falta = destino - viagem.scrollLeft;
  if (Math.abs(falta) < 1) { viagem.scrollLeft = destino; rumo = 0; return; }
  // Pelo menos um pixel por vez: o navegador arredonda a posição.
  viagem.scrollLeft += Math.sign(falta) * Math.max(1, Math.abs(falta) * 0.13);
  rumo = requestAnimationFrame(andar);
}
function ir(x) {
  destino = Math.max(0, Math.min(limite(), x));
  if (calmo.matches) viagem.scrollLeft = destino;
  else if (!rumo) rumo = requestAnimationFrame(andar);
}
const parar = () => { cancelAnimationFrame(rumo); rumo = 0; };
const empurrar = (quanto) => ir((rumo ? destino : viagem.scrollLeft) + quanto);

// Um quadro com texto que não coube rola por dentro antes de a viagem seguir.
function rolaPorDentro(alvo, dy) {
  for (let e = alvo; e && e !== viagem; e = e.parentElement) {
    const sobra = e.scrollHeight - e.clientHeight;
    if (sobra > 1 && getComputedStyle(e).overflowY === "auto" && (dy > 0 ? e.scrollTop < sobra - 1 : e.scrollTop > 0)) return true;
  }
  return false;
}
viagem.addEventListener("wheel", (e) => {
  if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { parar(); return; }
  if (rolaPorDentro(e.target, e.deltaY)) return;
  e.preventDefault();
  empurrar(e.deltaY * [1, 40, viagem.clientWidth][e.deltaMode]);
}, { passive: false });

// No celular, deslizar para o lado é do navegador; deslizar para cima também avança.
let toque = null;
viagem.addEventListener("touchstart", (e) => { parar(); toque = e.touches.length === 1 ? { y: e.touches[0].clientY, x: e.touches[0].clientX, v: 0 } : null; }, { passive: true });
viagem.addEventListener("touchmove", (e) => {
  if (!toque) return;
  const { clientX, clientY } = e.touches[0], dy = toque.y - clientY, dx = toque.x - clientX;
  Object.assign(toque, { x: clientX, y: clientY });
  if (Math.abs(dy) <= Math.abs(dx) || rolaPorDentro(e.target, dy)) { toque.v = 0; return; }
  toque.v = dy;
  viagem.scrollLeft += dy * 1.4;
}, { passive: true });
viagem.addEventListener("touchend", () => { if (toque && Math.abs(toque.v) > 3) empurrar(toque.v * 14); toque = null; });

const atual = () => secoes.findLastIndex((s) => s.offsetLeft <= viagem.scrollLeft + viagem.clientWidth * 0.45);
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches("input") || (e.key === " " && e.target.matches("button, a"))) return;
  const passo = { ArrowRight: 160, ArrowDown: 160, ArrowLeft: -160, ArrowUp: -160 }[e.key];
  const pagina = { PageDown: 1, PageUp: -1, " ": e.shiftKey ? -1 : 1 }[e.key];
  if (passo && rolaPorDentro(e.target, passo) && /Up|Down/.test(e.key)) return;
  if (passo) empurrar(passo);
  else if (pagina) empurrar(pagina * viagem.clientWidth * 0.9);
  else if (e.key === "Home") ir(0);
  else if (e.key === "End") ir(limite());
  else return;
  e.preventDefault();
});
document.addEventListener("click", (e) => {
  const elo = e.target.closest('a[href^="#"]'), secao = elo && de(elo.hash.slice(1));
  if (!secao) return;
  e.preventDefault();
  ir(secao.offsetLeft);
  history.replaceState(null, "", elo.hash);
  const titulo = secao.querySelector("h1, h2");
  titulo.tabIndex = -1;
  titulo.focus({ preventScroll: true });
});

function situar() {
  const i = atual();
  elos.forEach((a, k) => {
    if (k === i && !a.hasAttribute("aria-current")) {
      a.setAttribute("aria-current", "true");
      const faixa = a.closest("ol");
      faixa.scrollLeft = a.offsetLeft - (faixa.clientWidth - a.offsetWidth) / 2;
    } else if (k !== i) a.removeAttribute("aria-current");
  });
}
let mare;
viagem.addEventListener("scroll", () => { situar(); mare?.pedir(); }, { passive: true });
addEventListener("resize", situar);
if (location.hash) viagem.scrollLeft = de(location.hash.slice(1))?.offsetLeft ?? 0;
situar();
viagem.focus({ preventScroll: true });

// ---- O mar ----
mar(de("mar"), () => ({
  rolado: viagem.scrollLeft,
  quanto: Math.max(0, Math.min(1, viagem.scrollLeft / Math.max(1, limite()))),
  horizonte: innerWidth > 860 ? 0.4 : 0.56,
  busto: { meio: busto.offsetLeft + busto.offsetWidth / 2, topo: busto.offsetTop, largura: busto.offsetWidth },
}), () => pausa.click()).then((m) => {
  mare = m;
  document.documentElement.classList.add("com-mar");
  let parou = false;
  const parado = (sim) => {
    m.parar(sim);
    parou = sim;
    pausa.classList.toggle("parado", sim);
    pausa.querySelector("span").textContent = sim ? "Mover o mar" : "Parar o mar";
  };
  pausa.hidden = false;
  pausa.addEventListener("click", () => parado(!parou));
  parado(calmo.matches);
  calmo.addEventListener("change", () => parado(calmo.matches));
}).catch((e) => {
  document.documentElement.classList.add("sem-mar");
  console.info("O mar não pôde ser desenhado:", e.message);
});

// ---- A conta ----
const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 0 });
const emHoras = (h) => (h < 1 ? `${Math.round(h * 60)} minutos` : `${numero.format(h)} ${Math.round(h) === 1 ? "hora" : "horas"}`);
function contar() {
  const itens = Number(de("itens").value), minutos = Number(de("minutos").value), horas = (itens * minutos) / 60;
  de("v-itens").textContent = numero.format(itens);
  de("v-minutos").textContent = minutos;
  de("horas").textContent = emHoras(horas);
  de("ano").textContent = `Em um ano, ${emHoras(horas * 12)}.`;
}
de("conta").addEventListener("input", contar);
de("conta").addEventListener("submit", (e) => e.preventDefault());
contar();

// ---- A demonstração: um clique num item e ele reconhece os outros ----
const NOMES = ["o número", "o relator", "a data"];
const ITENS = [
  ["0000001", "Fulana de Tal", "12/03/2026"],
  ["0000002", "Beltrano de Souza", "14/03/2026"],
  ["0000003", "Sicrana Lima", "15/03/2026"],
  ["0000004", "Beltrano de Souza", "19/03/2026"],
  ["0000005", "Fulana de Tal", "21/03/2026"],
];
const marcados = new Set(), aviso = de("aviso"), coletar = de("coletar");
const juntar = (n) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} e ${n.at(-1)}` : n[0]);
de("demonstracao").querySelector("tbody").append(...ITENS.map((item) => {
  const linha = document.createElement("tr");
  item.forEach((texto, coluna) => {
    const b = document.createElement("button");
    Object.assign(b, { type: "button", textContent: texto });
    b.dataset.coluna = coluna;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => {
      marcados[marcados.has(coluna) ? "delete" : "add"](coluna);
      document.querySelectorAll("[data-coluna]").forEach((o) => {
        const sim = marcados.has(Number(o.dataset.coluna));
        o.setAttribute("aria-pressed", String(sim));
        if (Number(o.dataset.coluna) === coluna) o.classList.toggle("tocado", sim && o === b);
      });
      const nomes = [...marcados].sort().map((c) => NOMES[c]);
      aviso.textContent = nomes.length ? `Com um clique, ele achou ${juntar(nomes)} nos 5 itens.` : "Ele ainda não aprendeu nada desta página.";
      coletar.disabled = !nomes.length;
    });
    const casa = document.createElement("td");
    casa.append(b);
    linha.append(casa);
  });
  return linha;
}));
coletar.addEventListener("click", () => {
  aviso.textContent = "5 de 5 coletados. No Acetes, ele seguiria pelas próximas páginas da busca.";
});
