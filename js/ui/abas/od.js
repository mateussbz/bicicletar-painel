import { intervalo } from "../../lib/periodo.js";
import { combinarAnos, filtrarPares, topPares, totaisPorEstacao, histogramaDuracao, retDevPorDow, retDevPorMes } from "../../lib/od.js";
import { aceita } from "../../lib/filtros.js";
import { num, compacto } from "../../lib/formato.js";
import { barras, painelCartao, COR } from "../graficos.js";
import { montarFiltros, anosDoPeriodo } from "../filtrosLocais.js";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const FAIXAS = ["0", "10", "20", "30", "40", "50", "60", "70", "80", "90", "100", "110", "120+"];

export function montar(el, ctx) {
  const { estado, dados, meta, carregarLazy } = ctx;
  const { estacoes, estacaoMensal } = dados;
  const props = new Map(estacoes.features.map((f) => [f.properties.id, f.properties]));
  const nome = (id) => props.get(id)?.nome || `Estação ${id}`;
  const curto = (id) => `${id} ${nome(id)}`.slice(0, 22);
  const ord = (a, b) => a.localeCompare(b, "pt-BR");
  const listaEst = [...props.values()].sort((a, b) => a.id - b.id).map((p) => [p.id, `${p.id}, ${p.nome}`]);
  const bairros = [...new Set([...props.values()].map((p) => p.bairro))].sort(ord);
  const regionais = [...new Set([...props.values()].map((p) => p.regional))]
    .sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));

  const avisos = document.createElement("div");
  avisos.className = "avisos";
  el.append(avisos);
  let filtros = {};
  const f = montarFiltros(el, [
    { id: "origem", grupo: "Trajeto", rotulo: "Estação de origem", unico: true, tipo: "lista", todos: "Qualquer estação", opcoes: listaEst },
    { id: "destino", grupo: "Trajeto", rotulo: "Estação de destino", unico: true, tipo: "lista", todos: "Qualquer estação", opcoes: listaEst },
    { id: "bairro", grupo: "Onde", rotulo: "Bairro", plural: "bairros", tipo: "lista", todos: "Todos os bairros", opcoes: bairros.map((b) => [b, b]) },
    { id: "regional", grupo: "Onde", rotulo: "Regional", plural: "regionais", opcoes: regionais.map((r) => [r, r]),
      curto: (_v, t) => t.replace("SR ", ""), dica: (_v, t) => `Secretaria Regional ${t.replace("SR ", "")}` },
    { id: "mes", grupo: "Quando", rotulo: "Mês", plural: "meses", opcoes: MESES.map((m, i) => [i + 1, m]) },
    { id: "dow", grupo: "Quando", rotulo: "Dia da semana", plural: "dias", opcoes: DIAS.map((d, i) => [i, d]), curto: (_v, t) => t.slice(0, 3) },
  ], (v) => { if (v.origem?.[0] !== filtros.origem?.[0]) origemDaSelecao = false; filtros = v; atualizar(estado.get()); });

  const cPares = painelCartao(el, "Pares origem → destino mais frequentes");
  const gPares = barras(cPares, { rotulos: [], valores: [], cor: COR.c1, horizontal: true, classe: "muito-alto" });
  const nPares = document.createElement("p"); nPares.className = "nota-grafico"; cPares.append(nPares);
  const cO = painelCartao(el, "Estações de origem (retiradas)");
  const gO = barras(cO, { rotulos: [], valores: [], cor: COR.c2, horizontal: true, classe: "medio" });
  const cD = painelCartao(el, "Estações de destino (devoluções)");
  const gD = barras(cD, { rotulos: [], valores: [], cor: COR.c1, horizontal: true, classe: "medio" });
  const cH = painelCartao(el, "Duração média das viagens (% das viagens, faixas de 10 min)");
  const gH = barras(cH, { rotulos: FAIXAS, valores: [], cor: COR.c3, formatar: (v) => `${num(v, 0)}%` });
  const novaNota = (c) => { const p = document.createElement("p"); p.className = "nota-grafico"; c.append(p); return p; };
  const nH = novaNota(cH), nO = novaNota(cO), nD = novaNota(cD);
  const cS = painelCartao(el, "Viagens realizadas por mês");
  const gS = barras(cS, { rotulos: [], valores: [], cor: COR.c2 });
  const nS = document.createElement("p"); nS.className = "nota-grafico"; cS.append(nS);
  const graficos = [gPares, gO, gD, gH, gS];

  let pedido = 0, vivo = true, origemDaSelecao = false;
  async function atualizar(s) {
    if (!vivo) return;
    const meu = ++pedido;
    avisos.innerHTML = "";
    // A origem acompanha a estação selecionada no mapa (sem sobrescrever uma escolha manual).
    if (s.estacao != null && (!filtros.origem || origemDaSelecao)) {
      f.definir("origem", String(s.estacao)); filtros = f.valores(); origemDaSelecao = true;
    } else if (s.estacao == null && origemDaSelecao) {
      f.definir("origem", null); filtros = f.valores(); origemDaSelecao = false;
    }
    const iv = intervalo(s, meta);
    const anos = anosDoPeriodo(iv);
    const carregando = document.createElement("p");
    carregando.className = "carregando";
    carregando.textContent = `Carregando ${anos.length} ano(s) de viagens…`;
    avisos.append(carregando);
    const arquivos = {};
    const falhou = [];
    try {
      await Promise.all(anos.map(async (a) => {
        arquivos[a] = await carregarLazy(`od/ano-${a}.json`).catch(() => { falhou.push(a); return []; });
      }));
    } finally { carregando.remove(); }
    if (meu !== pedido || !vivo) return;
    if (falhou.length) aviso(`Não foi possível carregar os dados de ${falhou.join(", ")}; os totais estão incompletos.`);

    const origem = filtros.origem ? Number(filtros.origem[0]) : null;
    const destino = filtros.destino ? Number(filtros.destino[0]) : null;
    const geo = filtros.bairro || filtros.regional;
    const permitidas = geo ? new Set([...props.values()].filter((p) => aceita(filtros.bairro, p.bairro) && aceita(filtros.regional, p.regional)).map((p) => p.id)) : null;
    const pares = filtrarPares(combinarAnos(arquivos, anos), { origem, destino, estacoesPermitidas: permitidas });

    const top = topPares(pares, 15);
    gPares.atualizar({ rotulos: top.map(([o, d]) => (o === d
      ? [`${o} (ida e volta)`, nome(o).slice(0, 26)]
      : [`${o} → ${d}`, `${nome(o).slice(0, 12)} → ${nome(d).slice(0, 12)}`])),
      valores: top.map((p) => p[2]) });
    nPares.textContent = filtros.mes || filtros.dow ? "Lista de pares não é filtrada por mês ou dia da semana." : "";

    // origem e destino
    let ret, dev;
    if (filtros.mes || filtros.dow) {
      if (filtros.dow) {
        const dowArq = await carregarLazy("estacao_dow.json");
        if (meu !== pedido || !vivo) return;
        ({ ret, dev } = retDevPorDow(dowArq, anos, filtros.dow.map(Number)));
      } else {
        ({ ret, dev } = retDevPorMes(estacaoMensal, anos, filtros.mes.map(Number)));
      }
      if (permitidas) for (const mp of [ret, dev]) for (const id of [...mp.keys()]) if (!permitidas.has(id)) mp.delete(id);
    } else {
      ({ ret, dev } = totaisPorEstacao(pares));
    }
    const top10 = (mp) => [...mp.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const tO = top10(ret), tD = top10(dev);
    gO.atualizar({ rotulos: tO.map(([id]) => curto(id)), valores: tO.map((x) => x[1]) });
    gD.atualizar({ rotulos: tD.map(([id]) => curto(id)), valores: tD.map((x) => x[1]) });

    gH.atualizar({ rotulos: FAIXAS, valores: histogramaDuracao(pares).map((x) => x * 100) });
    nH.textContent = filtros.mes || filtros.dow ? "A duração não é filtrada por mês ou dia da semana." : "";
    const nOD = (filtros.mes || filtros.dow) && (origem != null || destino != null)
      ? "Com mês ou dia escolhidos, estes gráficos não aplicam os filtros de estação de origem/destino." : "";
    nO.textContent = nOD; nD.textContent = nOD;

    // série mensal (retiradas), respeitando origem/bairro/regional e mês
    const ids = origem != null ? [origem]
      : permitidas ? [...permitidas] : Object.keys(estacaoMensal.estacoes).map(Number);
    const rot = [], val = [];
    estacaoMensal.meses.forEach((mm, i) => {
      const [a, mes] = mm.split("-").map(Number);
      const d = Date.UTC(a, mes - 1, 1);
      if (d < Date.UTC(iv.inicio.getUTCFullYear(), iv.inicio.getUTCMonth(), 1) || d > iv.fim.getTime()) return;
      if (!aceita(filtros.mes, mes)) return;
      rot.push(`${MESES[mes - 1]}/${String(a).slice(2)}`);
      val.push(ids.reduce((acc, id) => acc + (estacaoMensal.estacoes[id]?.ret[i] || 0), 0));
    });
    gS.atualizar({ rotulos: rot, valores: val });
    nS.textContent = [destino != null ? "A série mostra as retiradas da origem/recorte escolhido (não filtra destino)." : "",
      filtros.dow ? "A série mensal não é filtrada por dia da semana." : ""].filter(Boolean).join(" ");
  }

  function aviso(texto) {
    const p = document.createElement("div");
    p.className = "aviso";
    p.textContent = texto;
    avisos.append(p);
  }

  atualizar(estado.get());
  return { atualizar, destruir: () => { vivo = false; graficos.forEach((g) => g.destruir()); } };
}

export { compacto };
