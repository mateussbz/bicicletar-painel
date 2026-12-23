import { chave, intervalo, lacunasBrutos, periodoSemBrutos } from "../../lib/periodo.js";
import { decodificar, filtrar, somarPor } from "../../lib/cubo.js";
import { num } from "../../lib/formato.js";
import { barras, barrasSeries, rosca, painelCartao, COR } from "../graficos.js";
import { montarFiltros, anosDoPeriodo } from "../filtrosLocais.js";
import { aceita } from "../../lib/filtros.js";

const SEXOS = ["Homem", "Mulher", "Não informado"];
const COR_SEXO = { Homem: COR.c1, Mulher: COR.c2, "Não informado": COR.neutro };
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const MEIOS = { BU: "Bilhete Único", APP: "Aplicativo", "APP-BU": "App + Bilhete Único" };
const FAIXAS = ["0–9", "10–19", "20–29", "30–39", "40–49", "50–59", "60–69", "70–79", "80–89", "90–99", "100–109", "110–119", "120+"];
const SEM_BRUTOS = "Não há dados detalhados (sexo, horário, meio, tipo de bike) para este período ou combinação de filtros.";

export function montar(el, ctx) {
  const { estado, dados, meta, carregarLazy } = ctx;
  const { periodos, estacoes, estacaoMensal } = dados;
  const props = new Map(estacoes.features.map((f) => [f.properties.id, f.properties]));
  const ord = (a, b) => a.localeCompare(b, "pt-BR");
  const bairros = [...new Set([...props.values()].map((p) => p.bairro))].sort(ord);
  const regionais = [...new Set([...props.values()].map((p) => p.regional))]
    .sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));

  const avisos = document.createElement("div");
  avisos.className = "avisos";
  el.append(avisos);
  const carregando = document.createElement("p");
  carregando.className = "carregando";
  carregando.textContent = "Carregando dados detalhados…";
  el.append(carregando);

  let cubo = null, duracao = null, estSexo = null, f = null;
  const graficos = [];
  let filtros = {};
  const corpo = document.createElement("div");
  corpo.className = "corpo";

  let vivo = true;
  Promise.all(["brutos/cubo.json", "brutos/duracao.json", "brutos/estacao_sexo.json"].map(carregarLazy))
    .then(([c, d, e]) => {
      if (!vivo) return;
      cubo = decodificar(c); duracao = decodificar(d); estSexo = decodificar(e);
      const valores = (campo) => [...new Set(cubo.map((l) => l[campo]))].sort(ord);
      f = montarFiltros(el, [
        { id: "bairro", grupo: "Onde", rotulo: "Bairro", plural: "bairros", tipo: "lista", todos: "Todos os bairros", opcoes: bairros.map((b) => [b, b]) },
        { id: "regional", grupo: "Onde", rotulo: "Regional", plural: "regionais", opcoes: regionais.map((r) => [r, r]),
          curto: (_v, t) => t.replace("SR ", ""), dica: (_v, t) => `Secretaria Regional ${t.replace("SR ", "")}` },
        { id: "mes", grupo: "Quando", rotulo: "Mês", plural: "meses", opcoes: MESES.map((m, i) => [i + 1, m]) },
        { id: "dow", grupo: "Quando", rotulo: "Dia da semana", plural: "dias", opcoes: DIAS.map((d, i) => [i, d]), curto: (_v, t) => t.slice(0, 3) },
        { id: "periodo", grupo: "Quando", rotulo: "Período do dia", plural: "períodos", opcoes: ["Madrugada", "Manhã", "Tarde", "Noite", "Não informado"].map((p) => [p, p]) },
        { id: "meio", grupo: "Como", rotulo: "Meio de retirada", plural: "meios", opcoes: valores("meio").filter((m) => m != null && m !== "").map((m) => [m, MEIOS[m] || m]) },
        { id: "tipo", grupo: "Como", rotulo: "Tipo de bike", plural: "tipos", opcoes: valores("tipo_bike").filter((t) => t != null && t !== "").map((t) => [t, t === "NA" ? "Não informado" : t]) },
      ], (v) => { filtros = v; atualizar(estado.get()); });
      carregando.remove();
      el.append(corpo);
      montarGraficos();
      atualizar(estado.get());
    })
    .catch(() => { if (vivo) carregando.textContent = "Não foi possível carregar os dados detalhados."; });

  let gSexo, gDur, gDurAno, gAno, gTop, cSexo, cDur, cDurAno, cAno, cTop;
  function montarGraficos() {
    cSexo = painelCartao(corpo, "% das viagens por sexo");
    gSexo = rosca(cSexo, { rotulos: SEXOS, valores: [0, 0, 0], cores: SEXOS.map((s) => COR_SEXO[s]) });
    cDur = painelCartao(corpo, "Duração das viagens por sexo (% das viagens de cada grupo)");
    gDur = barrasSeries(cDur, { rotulos: FAIXAS.map((x) => x.replace("–", "–​")), series: [],
      formatar: (v) => `${num(v, 0)}%` });
    cDurAno = painelCartao(corpo, "Duração média por ano e sexo (min)");
    gDurAno = barrasSeries(cDurAno, { rotulos: [], series: [], formatar: (v) => num(v, 0) });
    cAno = painelCartao(corpo, "Viagens por ano (retiradas)");
    gAno = barras(cAno, { rotulos: [], valores: [], cor: COR.c1 });
    cTop = painelCartao(corpo, "Estações mais usadas (retiradas + devoluções)");
    gTop = barras(cTop, { rotulos: [], valores: [], cor: COR.c1, horizontal: true, classe: "alto",
      aoClicar: (i) => { const id = topIds[i]; if (ctx.mapa) ctx.mapa.destacar(id); else estado.set({ estacao: id }); } });
    const n = document.createElement("p");
    n.className = "nota-grafico";
    n.textContent = "Clique numa barra para ver a estação no mapa.";
    cTop.append(n);
    graficos.push(gSexo, gDur, gDurAno, gAno, gTop);
  }

  function nota(cartaoEl, texto) {
    let p = cartaoEl.querySelector(".nota-filtro");
    if (!p) { p = document.createElement("p"); p.className = "nota-grafico nota-filtro"; cartaoEl.append(p); }
    p.textContent = texto || "";
  }

  function vazio(cartaoEl, ativo) {
    cartaoEl.querySelector(".grafico").style.display = ativo ? "none" : "";
    let p = cartaoEl.querySelector(".vazio");
    if (ativo && !p) { p = document.createElement("p"); p.className = "vazio"; p.textContent = SEM_BRUTOS; cartaoEl.append(p); }
    if (!ativo && p) p.remove();
  }

  let topIds = [];
  function atualizar(s) {
    // avisos
    avisos.innerHTML = "";
    const lac = lacunasBrutos(s, meta);
    if (lac.length && !periodoSemBrutos(s, meta)) {
      aviso(`Dados de sexo/horário indisponíveis para ${lac.join(" e ")}; valores referem-se ao restante do período.`);
    }
    if (!cubo) return;
    const umaEstacao = s.estacao != null;
    cDur.style.display = umaEstacao ? "none" : "";
    cTop.style.display = umaEstacao ? "none" : "";

    const per = periodos[chave(s)].estacoes;
    const anos = anosDoPeriodo(intervalo(s, meta));
    const semBrutos = periodoSemBrutos(s, meta);

    // estações no recorte geográfico (bairro/regional/estação)
    const geo = filtros.bairro || filtros.regional || s.estacao != null;
    const ids = Object.keys(per).map(Number).filter((id) => {
      const p = props.get(id);
      return p && aceita(filtros.bairro, p.bairro) && aceita(filtros.regional, p.regional)
        && (s.estacao == null || id === s.estacao);
    });
    const idSet = new Set(ids);
    const filtrosCubo = { anos, meses: filtros.mes?.map(Number) ?? null, dows: filtros.dow?.map(Number) ?? null,
      periodos: filtros.periodo ?? null, meios: filtros.meio ?? null, tiposBike: filtros.tipo ?? null };
    const algumFiltroCubo = filtros.mes || filtros.dow || filtros.periodo || filtros.meio || filtros.tipo;

    // sem dados detalhados no recorte (período inteiro ou filtros que zeram)
    const nRecorte = semBrutos ? 0 : (geo
      ? estSexo.filter((l) => idSet.has(l.estacao) && anos.includes(l.ano)).reduce((a, l) => a + l.n, 0)
      : filtrar(cubo, filtrosCubo).reduce((a, l) => a + l.n, 0));
    const vazioBrutos = nRecorte === 0;
    [cSexo, cDur, cDurAno].forEach((c) => vazio(c, vazioBrutos));
    if (!vazioBrutos) {
      // 1) sexo
      let porSexo;
      if (geo) {
        porSexo = somarPor(estSexo.filter((l) => idSet.has(l.estacao) && anos.includes(l.ano)), "sexo");
        nota(cSexo, algumFiltroCubo ? "Com bairro, regional ou estação escolhidos, este gráfico não aplica os filtros de mês, dia, período, meio e tipo de bike." : "");
      } else {
        porSexo = somarPor(filtrar(cubo, filtrosCubo), "sexo");
        nota(cSexo, "");
      }
      gSexo.atualizar({ rotulos: SEXOS, valores: SEXOS.map((x) => porSexo.get(x)?.n || 0) });

      // 2) duração por faixa e sexo
      const dur = duracao.filter((l) => anos.includes(l.ano) && aceita(filtros.regional, l.regional));
      const series = ["Homem", "Mulher"].map((sx) => {
        const linhas = dur.filter((l) => l.sexo === sx);
        const tot = linhas.reduce((a, l) => a + l.n, 0) || 1;
        const v = FAIXAS.map((_, i) => linhas.filter((l) => l.faixa === i).reduce((a, l) => a + l.n, 0) / tot * 100);
        return { nome: sx, cor: COR_SEXO[sx], valores: v };
      });
      gDur.atualizar({ rotulos: FAIXAS, series });
      nota(cDur, filtros.bairro || s.estacao != null || algumFiltroCubo
        ? "Este gráfico considera apenas período e regional." : "");

      // 3) duração média por ano e sexo
      const base = geo ? estSexo.filter((l) => idSet.has(l.estacao)) : filtrar(cubo, { ...filtrosCubo, anos: null });
      const anosG = anos.filter((a) => base.some((l) => l.ano === a));
      gDurAno.atualizar({ rotulos: anosG.map(String), series: ["Homem", "Mulher"].map((sx) => ({
        nome: sx, cor: COR_SEXO[sx], valores: anosG.map((a) => {
          const m = somarPor(base.filter((l) => l.ano === a && l.sexo === sx), "sexo").get(sx);
          return m && m.n ? m.soma_dur / m.n : null;
        }) })) });
    }

    // 4) viagens por ano (matriz completa)
    const meses = estacaoMensal.meses;
    const porAno = new Map();
    for (const id of ids) {
      const ret = estacaoMensal.estacoes[id]?.ret || [];
      ret.forEach((v, i) => {
        const [a, m] = meses[i].split("-").map(Number);
        if (!anos.includes(a) || !aceita(filtros.mes, m)) return;
        porAno.set(a, (porAno.get(a) || 0) + v);
      });
    }
    const anosV = anos.filter((a) => porAno.has(a));
    gAno.atualizar({ rotulos: anosV.map(String), valores: anosV.map((a) => porAno.get(a)) });
    nota(cAno, filtros.dow || filtros.periodo || filtros.meio || filtros.tipo
      ? "Este gráfico considera período, mês, bairro, regional e estação (não dia, horário, meio ou tipo de bike)." : "");

    // 5) top estações
    const top = ids.map((id) => [id, per[id][0] + per[id][1]]).sort((a, b) => b[1] - a[1]).slice(0, 12);
    topIds = top.map((t) => t[0]);
    gTop.atualizar({ rotulos: top.map(([id]) => `${id} · ${props.get(id).nome}`.slice(0, 30)), valores: top.map((t) => t[1]) });
    nota(cTop, algumFiltroCubo ? "Este gráfico considera período, bairro e regional (não mês, dia, horário, meio ou tipo de bike)." : "");
  }

  function aviso(texto) {
    const p = document.createElement("div");
    p.className = "aviso";
    p.textContent = texto;
    avisos.append(p);
  }

  atualizar(estado.get());
  return { atualizar: (s) => { if (vivo) atualizar(s); },
    destruir: () => { vivo = false; graficos.forEach((g) => g.destruir()); } };
}
