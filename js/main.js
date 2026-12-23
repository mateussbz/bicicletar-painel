import { carregarIniciais, carregarLazy } from "./dados.js";
import { criarEstado } from "./lib/estado.js";
import { chave, estadoInicial, rotulo, intervalo } from "./lib/periodo.js";
import { selecaoValida, reconciliarSelecao, mensagemEstacaoInativa } from "./lib/selecao.js";
import { mesAno, num, compacto, MESES } from "./lib/formato.js";
import { montarFiltroAno } from "./ui/filtroAno.js";

const ABAS = {
  resumo: () => import("./ui/abas/resumo.js"),
  viagens: () => import("./ui/abas/viagens.js"),
  estacao: () => import("./ui/abas/estacao.js"),
  od: () => import("./ui/abas/od.js"),
  classificacao: () => import("./ui/abas/classificacao.js"),
};

function lerUrl(meta, inicial) {
  const q = new URLSearchParams(location.search);
  const s = { ...inicial };
  if (["ate", "so"].includes(q.get("modo"))) s.modo = q.get("modo");
  const ano = Number(q.get("ano"));
  if (meta.cobertura.anos.includes(ano)) s.ano = ano;
  if (q.get("aba") in ABAS) s.aba = q.get("aba");
  if (q.get("estacao")) s.estacao = Number(q.get("estacao"));
  return s;
}

function gravarUrl(s, inicial) {
  const q = new URLSearchParams();
  if (s.modo !== inicial.modo) q.set("modo", s.modo);
  if (s.ano !== inicial.ano) q.set("ano", s.ano);
  if (s.aba !== inicial.aba) q.set("aba", s.aba);
  if (s.estacao != null) q.set("estacao", s.estacao);
  const qs = q.toString();
  history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
}

const mesDe = (d) => `${MESES[d.getUTCMonth()]}/${d.getUTCFullYear()}`;
const NOME_CLASSE = { A: "muito alto", B: "alto", C: "médio", D: "baixo", E: "muito baixo" };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** Frase do topo: quantas viagens e em que intervalo, em linguagem direta. */
function frasePeriodo(s, meta, periodos) {
  const { inicio, fim } = intervalo(s, meta);
  const t = periodos[chave(s)].totais;
  const anoCheio = inicio.getUTCMonth() === 0 && inicio.getUTCDate() === 1 && fim.getUTCMonth() === 11 && fim.getUTCDate() === 31;
  const quando = s.modo === "so" && anoCheio ? `em ${s.ano}` : `de ${mesDe(inicio)} a ${mesDe(fim)}`;
  return `<strong>${compacto(t.viagens)} viagens</strong> em ${num(t.estacoes)} estações, ${quando}`;
}

/** Faixa da estação selecionada (ou do aviso de estação que não operava no período). */
function faixaSelecao(el, s, meta, dados, aoLimpar) {
  const props = (id) => dados.estacoes.features.find((f) => f.properties.id === id)?.properties;
  if (s.estacao != null) {
    const p = props(s.estacao);
    const l = dados.periodos[chave(s)].estacoes[s.estacao];
    if (!p || !l) { el.hidden = true; return; }
    el.className = "selecao";
    el.innerHTML = `<span class="num-est" aria-hidden="true">${p.id}</span><div class="info">
      <div class="nome">Estação selecionada: ${esc(p.nome)}</div>
      <div class="det">${esc(p.bairro)}, ${esc(p.regional)}. ${num((l[0] + l[1]) / l[2], 1)} viagens/dia, uso ${NOME_CLASSE[l[3]]}.</div></div>
      <button type="button">Ver todas</button>`;
  } else if (s.estacaoInativa != null) {
    const p = props(s.estacaoInativa);
    const quando = rotulo(s, meta).replace(/^Só /, "").replace(/^Até /, "até ").replace("Todo o período", "todo o período");
    el.className = "selecao inativa";
    el.innerHTML = `<div class="info"><div class="det">${esc(mensagemEstacaoInativa(p ? `A estação ${p.id}, ${p.nome},` : "A estação escolhida", quando))}
      A seleção volta quando o período incluir a estação.</div></div><button type="button">Esquecer estação</button>`;
  } else { el.hidden = true; return; }
  el.hidden = false;
  el.querySelector("button").addEventListener("click", aoLimpar);
}

function rodape(meta) {
  const c = meta.cobertura;
  const mini = meta.residuo_mini_pct > 0
    ? `Exclui o Minibicicletar; resíduo estimado &lt; ${num(Math.ceil(meta.residuo_mini_pct * 10) / 10, 1)}% em períodos sem dados detalhados.`
    : "Não inclui o Minibicicletar (sistema infantil), já excluído na base da Prefeitura.";
  return `Dados de ${mesAno(c.inicio.slice(0, 7))} a ${mesAno(c.fim.slice(0, 7))}. ${mini} `
    + "Dados: Prefeitura de Fortaleza / Bicicletar · Malha cicloviária: Ciclourb · Mapa base: © Esri, © OpenStreetMap.";
}

async function iniciar() {
  const dados = await carregarIniciais();
  const { meta } = dados;
  const inicial = estadoInicial(meta);
  const estado = criarEstado({ ...lerUrl(meta, inicial), estacaoInativa: null });
  const ctx = { estado, dados, meta, carregarLazy };
  document.getElementById("rodape").innerHTML = rodape(meta);

  montarFiltroAno(document.getElementById("filtro-ano"), estado, meta, dados.diario);
  const frase = document.getElementById("frase-periodo");
  const faixa = document.getElementById("selecao");
  const pintarTopo = (s) => {
    frase.innerHTML = frasePeriodo(s, meta, dados.periodos);
    faixaSelecao(faixa, s, meta, dados, () => estado.set({ estacao: null, estacaoInativa: null }));
  };

  // Regra: se a estação escolhida não operava no novo período, a seleção é desfeita (com aviso).
  estado.assinar((s, mudou) => {
    const ajuste = reconciliarSelecao(s, mudou, dados.periodos);
    if (Object.keys(ajuste).length) { estado.set(ajuste); return; }
    pintarTopo(s);
    gravarUrl(s, inicial);
  });
  if (!selecaoValida(estado.get().estacao, dados.periodos, chave(estado.get()))) estado.set({ estacao: null });
  pintarTopo(estado.get());

  try {
    const { montarMapa } = await import("./ui/mapa.js");
    ctx.mapa = montarMapa(document.getElementById("mapa"), estado, dados);
  } catch (e) {
    console.warn("Mapa indisponível:", e);
  }

  // Abas
  const conteudo = document.getElementById("conteudo");
  const botoes = document.querySelectorAll(".abas button");
  let atual = null;
  let pedido = 0;
  async function abrir(nome) {
    const meu = ++pedido;
    botoes.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === nome)));
    if (atual?.destruir) atual.destruir();
    atual = null;
    conteudo.innerHTML = '<p class="carregando">Carregando…</p>';
    const mod = await ABAS[nome]();
    if (meu !== pedido) return;
    conteudo.innerHTML = "";
    atual = mod.montar(conteudo, ctx);
  }
  botoes.forEach((b) => b.addEventListener("click", () => estado.set({ aba: b.dataset.aba })));
  estado.assinar((s, mudou) => {
    if (mudou.has("aba")) abrir(s.aba);
    else if (atual?.atualizar) atual.atualizar(s, mudou);
  });
  await abrir(estado.get().aba);

  if (new URLSearchParams(location.search).has("bench")) bench(estado, meta);
}

async function bench(estado, meta) {
  const espera = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
  const linhas = [];
  for (const modo of ["ate", "so"]) {
    for (const ano of meta.cobertura.anos) {
      const t0 = performance.now();
      estado.set({ modo, ano });
      await espera();
      linhas.push(`${modo}-${ano}\t${(performance.now() - t0).toFixed(1)}`);
    }
  }
  const el = document.getElementById("bench");
  el.textContent = linhas.join("\n");
  el.dataset.pronto = "1";
}

iniciar().catch((e) => {
  console.error(e);
  document.getElementById("conteudo").innerHTML =
    '<p class="vazio">Não foi possível carregar os dados do painel. Tente recarregar a página.</p>';
});

export { rotulo };
