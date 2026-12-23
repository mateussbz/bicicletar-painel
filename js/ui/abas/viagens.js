import { intervalo } from "../../lib/periodo.js";
import { fatiar, mediaPorDiaSemana, mediaPorMes, acumulado, mediaMovel, variacao } from "../../lib/series.js";
import { serieMensalEstacao, mediaPorMesEstacao, mediaPorDowEstacao, resumoEstacao } from "../../lib/estacaoSel.js";
import { chave } from "../../lib/periodo.js";
import { num, compacto, pct } from "../../lib/formato.js";
import { barras, serieTempo, painelCartao, COR } from "../graficos.js";

const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function montar(el, { estado, dados, meta, carregarLazy }) {
  const { diario, estacaoMensal, periodos, estacoes } = dados;
  const props = new Map(estacoes.features.map((f) => [f.properties.id, f.properties]));

  const notaEst = document.createElement("p");
  notaEst.className = "nota-grafico";
  notaEst.textContent = "Viagens da estação = retiradas + devoluções. Não há registro diário por estação: "
    + "as séries de viagens por dia e acumuladas aparecem mês a mês.";
  notaEst.hidden = true;
  el.append(notaEst);

  const cDow = painelCartao(el, "Média de viagens por dia da semana");
  const gDow = barras(cDow, { rotulos: DIAS, valores: [], cor: COR.c2, formatar: (v) => num(v) });
  const cMes = painelCartao(el, "Média de viagens por dia, em cada mês");
  const gMes = barras(cMes, { rotulos: MESES, valores: [], cor: COR.c1, formatar: (v) => num(v) });
  const cDia = painelCartao(el, "Viagens por dia");
  const selo = cDia.querySelector(".extra");
  const gDia = serieTempo(cDia, { x: [0, 1], series: [], classe: "medio" });
  const cAcu = painelCartao(el, "Viagens acumuladas");
  const gAcu = serieTempo(cAcu, { x: [0, 1], series: [], area: true });

  let pedido = 0, vivo = true;
  async function atualizarEstacao(s, id) {
    const meu = ++pedido;
    const iv = intervalo(s, meta);
    const pr = props.get(id);
    const anos = [];
    for (let a = iv.inicio.getUTCFullYear(); a <= iv.fim.getUTCFullYear(); a++) anos.push(a);

    gMes.atualizar({ rotulos: MESES, valores: mediaPorMesEstacao(estacaoMensal, id, iv, pr.primeira_viagem)
      .map((v) => (v == null ? null : Math.round(v * 10) / 10)) });

    const sm = serieMensalEstacao(estacaoMensal, id, iv);
    const x = sm.meses.map((mm) => { const [a, m] = mm.split("-").map(Number); return Date.UTC(a, m - 1, 1); });
    const media = sm.valores.reduce((a, b) => a + b, 0) / (sm.valores.length || 1);
    cDia.querySelector("h3").textContent = "Viagens por mês";
    selo.innerHTML = "";
    gDia.atualizar({ x, series: [{ nome: "Viagens/mês", valores: sm.valores, cor: COR.c2 }],
      linhaMedia: { valor: media, rotulo: `Média ${num(media)}` }, mensal: true });
    // acumulado inclui as viagens da estação antes do início do período, como no sistema
    const antes = serieMensalEstacao(estacaoMensal, id, { inicio: new Date(Date.UTC(1900, 0, 1)),
      fim: new Date(Date.UTC(iv.inicio.getUTCFullYear(), iv.inicio.getUTCMonth(), 0)) }).valores.reduce((a, b) => a + b, 0);
    let acc = antes;
    cAcu.querySelector("h3").textContent = "Viagens acumuladas, mês a mês";
    gAcu.atualizar({ x, series: [{ nome: "Viagens acumuladas", valores: sm.valores.map((v) => (acc += v)), cor: COR.c1 }], mensal: true });

    const dow = await carregarLazy("estacao_dow.json").catch(() => null);
    if (meu !== pedido || !vivo) return;
    gDow.atualizar({ rotulos: DIAS, valores: dow
      ? mediaPorDowEstacao(dow, id, anos, iv, pr.primeira_viagem).map((v) => (v == null ? null : Math.round(v * 10) / 10))
      : [] });
  }

  function atualizar(s) {
    const sel = s.estacao != null && props.has(s.estacao) && resumoEstacao(periodos, chave(s), s.estacao) ? s.estacao : null;
    notaEst.hidden = sel == null;
    if (sel != null) { atualizarEstacao(s, sel); return; }
    ++pedido;
    cAcu.querySelector("h3").textContent = "Viagens acumuladas";
    const f = fatiar(diario, intervalo(s, meta));
    const x = f.datas.map((d) => d.getTime());
    gDow.atualizar({ rotulos: DIAS, valores: mediaPorDiaSemana(f).map((v) => (v == null ? null : Math.round(v))) });
    const mm = mediaPorMes(f);
    gMes.atualizar({ rotulos: MESES, valores: mm.map((v) => (v == null ? null : Math.round(v))) });

    const media = f.v.reduce((a, b) => a + b, 0) / (f.v.length || 1);
    gDia.atualizar({ x, series: [
      { nome: "Viagens/dia", valores: f.v, cor: "#9cb9d6", espessura: 1, ordem: 2 },
      { nome: "Média móvel (30 dias)", valores: mediaMovel(f.v, 30), cor: COR.c2 },
    ], linhaMedia: { valor: media, rotulo: `Média ${num(media)}` } });
    gAcu.atualizar({ x, series: [{ nome: "Viagens acumuladas", valores: acumulado(f), cor: COR.c1 }] });

    const v = variacao(diario, s, meta);
    selo.innerHTML = v
      ? `<span class="selo ${v.valor < 0 ? "neg" : ""}" title="Média diária de ${s.ano} comparada com o mesmo período do ano anterior">${v.valor >= 0 ? "+" : ""}${pct(v.valor)} vs ${v.base}</span>`
      : "";
    cDia.querySelector("h3").textContent = "Viagens por dia";
  }

  atualizar(estado.get());
  return { atualizar, destruir: () => { vivo = false; [gDow, gMes, gDia, gAcu].forEach((g) => g.destruir()); } };
}

export { compacto };
