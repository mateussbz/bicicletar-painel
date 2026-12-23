import { chave, intervalo } from "../../lib/periodo.js";
import { num, compacto, pct } from "../../lib/formato.js";
import { barrasSeries, rosca, painelCartao, COR } from "../graficos.js";
import { montarFiltros, anosDoPeriodo } from "../filtrosLocais.js";
import { CORES_CLASSE } from "../mapa.js";
import { aceita } from "../../lib/filtros.js";
import { resumoEstacao, posicaoEstacao } from "../../lib/estacaoSel.js";

const CLASSES = ["A", "B", "C", "D", "E"];
const NOME = { A: "Muito alta", B: "Alta", C: "Média", D: "Baixa", E: "Muito baixa" };
const PERFIS = ["Geradora", "Equilibrada", "Atratora"];

export function montar(el, { estado, dados, meta }) {
  const { periodos, estacoes } = dados;
  const props = new Map(estacoes.features.map((f) => [f.properties.id, f.properties]));
  const ord = (a, b) => a.localeCompare(b, "pt-BR");
  const bairros = [...new Set([...props.values()].map((p) => p.bairro))].sort(ord);
  const regionais = [...new Set([...props.values()].map((p) => p.regional))]
    .sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));

  const exp = painelCartao(el, "Como as estações são classificadas");
  exp.insertAdjacentHTML("beforeend", `<p class="explica"><strong>Classe</strong> = viagens por dia de operação
    (retiradas + devoluções ÷ dias desde que a estação começou a operar no período), dividida em 5 faixas com o mesmo
    número de estações. <strong>Perfil</strong> = se a estação mais empresta (geradora) ou mais recebe (atratora)
    bicicletas; equilibrada quando a diferença fica em até 10%.</p>`);

  // Posição da estação selecionada (substitui os comparativos, que não se aplicam a uma estação só)
  const cPos = painelCartao(el, "Posição da estação");
  const posBox = document.createElement("div");
  cPos.append(posBox);

  let filtros = {};
  montarFiltros(el, [
    { id: "bairro", grupo: "Onde", rotulo: "Bairro", plural: "bairros", tipo: "lista", todos: "Todos os bairros", opcoes: bairros.map((b) => [b, b]) },
    { id: "regional", grupo: "Onde", rotulo: "Regional", plural: "regionais", opcoes: regionais.map((r) => [r, r]),
      curto: (_v, t) => t.replace("SR ", ""), dica: (_v, t) => `Secretaria Regional ${t.replace("SR ", "")}` },
  ], (v) => { filtros = v; atualizar(estado.get()); });

  const grade = document.createElement("div");
  grade.className = "classes";
  el.append(grade);

  const cAno = painelCartao(el, "Retiradas por classe, por ano");
  const gAno = barrasSeries(cAno, { rotulos: [], series: [], empilhado: true, classe: "medio" });
  const nAno = document.createElement("p"); nAno.className = "nota-grafico";
  nAno.textContent = "Cada ano usa a classificação daquele ano.";
  cAno.append(nAno);
  const cPct = painelCartao(el, "% das retiradas por classe");
  const gPct = rosca(cPct, { rotulos: CLASSES.map((c) => `${c} · ${NOME[c]}`), valores: [], cores: CLASSES.map((c) => CORES_CLASSE[c]) });
  const cTop = painelCartao(el, "10 estações mais usadas");
  const gTop = barrasSeries(cTop, { rotulos: [], series: [], horizontal: true, classe: "alto" });
  const cPerf = painelCartao(el, "Perfil de fluxo");
  const perfBox = document.createElement("div");
  cPerf.append(perfBox);

  const dentro = (id) => {
    const p = props.get(id);
    return p && aceita(filtros.bairro, p.bairro) && aceita(filtros.regional, p.regional);
  };

  const comparativos = () => [el.querySelector(".filtros-locais"), grade, cAno, cPct, cTop, cPerf];
  function atualizarEstacao(s, id) {
    const r = resumoEstacao(periodos, chave(s), id);
    const pos = posicaoEstacao(periodos, chave(s), id);
    const daClasse = Object.values(periodos[chave(s)].estacoes).filter((x) => x[3] === r.classe)
      .map(([a, b, d]) => (d ? (a + b) / d : 0));
    const fmt = (v) => num(v, v < 10 ? 1 : 0);
    posBox.innerHTML = `<div class="kpis tres">
        <div class="kpi"><h3>Classe</h3><div class="valor">${r.classe}</div><div class="nota">${NOME[r.classe]}</div></div>
        <div class="kpi"><h3>Ranking</h3><div class="valor">${pos.posicao}ª</div><div class="nota">de ${num(pos.total)} estações</div></div>
        <div class="kpi"><h3>Perfil</h3><div class="valor">${r.perfil}</div><div class="nota">saldo ${r.saldo > 0 ? "+" : ""}${pct(r.saldo, 0)}</div></div></div>
      <p class="explica">A estação faz ${num(r.porDia, 1)} viagens por dia de operação. A classe ${NOME[r.classe].toLowerCase()} (${r.classe})
        reúne, neste período, ${num(daClasse.length)} estações entre ${fmt(Math.min(...daClasse))} e ${fmt(Math.max(...daClasse))} viagens/dia.
        Saldo = (retiradas − devoluções) ÷ total: ${num(r.ret)} retiradas e ${num(r.dev)} devoluções.</p>
      <p class="nota-grafico">Os comparativos entre estações (classes, ranking e perfil de fluxo) voltam ao clicar em "Ver todas".</p>`;
  }

  function atualizar(s) {
    const sel = s.estacao != null && props.has(s.estacao) && resumoEstacao(periodos, chave(s), s.estacao) ? s.estacao : null;
    cPos.style.display = sel != null ? "" : "none";
    comparativos().forEach((x) => { if (x) x.style.display = sel != null ? "none" : ""; });
    if (sel != null) { atualizarEstacao(s, sel); return; }
    const per = periodos[chave(s)].estacoes;
    const linhas = Object.entries(per).map(([id, [ret, dev, dias, classe, perfil]]) => ({ id: +id, ret, dev, dias, classe, perfil }))
      .filter((l) => dentro(l.id));

    grade.innerHTML = "";
    for (const c of CLASSES) {
      const ls = linhas.filter((l) => l.classe === c);
      const ret = ls.reduce((a, l) => a + l.ret, 0), dev = ls.reduce((a, l) => a + l.dev, 0);
      const d = document.createElement("div");
      d.className = "cartao classe-cartao";
      d.style.borderLeftColor = CORES_CLASSE[c];
      d.innerHTML = `<h3>${NOME[c]} (${c})</h3><div class="linha"><span>Estações</span><strong>${num(ls.length)}</strong></div>
        <div class="linha"><span>Retiradas</span><strong>${num(ret)}</strong></div>
        <div class="linha"><span>Devoluções</span><strong>${num(dev)}</strong></div>
        <div class="linha"><span>Total</span><strong>${num(ret + dev)}</strong></div>`;
      grade.append(d);
    }

    const anos = anosDoPeriodo(intervalo(s, meta));
    gAno.atualizar({ rotulos: anos.map(String), series: CLASSES.map((c) => ({ nome: c, cor: CORES_CLASSE[c],
      valores: anos.map((a) => Object.entries(periodos[`so-${a}`].estacoes)
        .filter(([id, x]) => x[3] === c && dentro(+id)).reduce((acc, [, x]) => acc + x[0], 0)) })) });

    gPct.atualizar({ rotulos: CLASSES.map((c) => `${c} · ${NOME[c]}`),
      valores: CLASSES.map((c) => linhas.filter((l) => l.classe === c).reduce((a, l) => a + l.ret, 0)),
      cores: CLASSES.map((c) => CORES_CLASSE[c]) });

    const top = [...linhas].sort((a, b) => (b.ret + b.dev) - (a.ret + a.dev)).slice(0, 10);
    gTop.atualizar({ rotulos: top.map((l) => `${l.id} · ${props.get(l.id).nome}`.slice(0, 26)), series: [
      { nome: "Retiradas", cor: COR.c2, valores: top.map((l) => l.ret) },
      { nome: "Devoluções", cor: COR.c1, valores: top.map((l) => l.dev) },
    ] });

    const saldo = (l) => (l.ret - l.dev) / ((l.ret + l.dev) || 1);
    const lista = (perfil, sinal) => linhas.filter((l) => l.perfil === perfil)
      .sort((a, b) => sinal * (saldo(b) - saldo(a))).slice(0, 5)
      .map((l) => `<li>${l.id} · ${props.get(l.id).nome} <span style="color:var(--muted)">(${saldo(l) > 0 ? "+" : ""}${pct(saldo(l), 0)})</span></li>`).join("");
    const cont = Object.fromEntries(PERFIS.map((p) => [p, linhas.filter((l) => l.perfil === p).length]));
    perfBox.innerHTML = `<div class="kpis tres">
      ${PERFIS.map((p) => `<div class="kpi"><h3>${p}s</h3><div class="valor">${num(cont[p])}</div></div>`).join("")}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:.6rem;margin-top:.6rem;font-size:.78rem">
        <div><strong>Mais geradoras</strong><ol style="padding-left:1.1rem;margin:.3rem 0">${lista("Geradora", 1) || "<li>—</li>"}</ol></div>
        <div><strong>Mais atratoras</strong><ol style="padding-left:1.1rem;margin:.3rem 0">${lista("Atratora", -1) || "<li>—</li>"}</ol></div>
      </div>
      <p class="nota-grafico">Saldo = (retiradas − devoluções) ÷ total da estação no período.</p>`;
  }

  atualizar(estado.get());
  return { atualizar, destruir: () => [gAno, gPct, gTop].forEach((g) => g.destruir()) };
}

export { compacto };
