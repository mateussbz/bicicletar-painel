// Gráficos (Chart.js) no padrão visual do painel.
// Barras finas com ponta arredondada, linhas de 2px, grade recessiva, dica ao passar o mouse,
// rótulos de valor só quando cabem (<= 13 barras).
import { num, compacto } from "../lib/formato.js";

export const COR = { c1: "#2c6496", c2: "#d0701c", c3: "#3f8a5a", neutro: "#a39a85", apagado: "#e4d9ba",
  texto: "#4D3A08", texto2: "#79693F", grade: "#ece4cc" };
export const RAMPA_COORTE = ["#a9c0d3", "#6f93b3", "#2c6496", "#193349"];

const C = window.Chart;
C.defaults.font.family = "Poppins, system-ui, sans-serif";
C.defaults.font.size = 11;
C.defaults.color = COR.texto2;
C.defaults.animation = false;
C.defaults.maintainAspectRatio = false;
C.defaults.plugins.legend.labels.boxWidth = 10;
C.defaults.plugins.legend.labels.boxHeight = 10;
C.defaults.plugins.tooltip.backgroundColor = "#193349";
C.defaults.plugins.tooltip.cornerRadius = 8;
C.defaults.plugins.tooltip.titleFont = { weight: "600" };
C.defaults.plugins.tooltip.padding = 8;

// Rótulo de valor na ponta das barras (texto na cor de texto, nunca na cor da série).
const rotulosBarras = {
  id: "rotulosBarras",
  afterDatasetsDraw(chart, _a, opts) {
    if (!opts || !opts.ativo) return;
    const { ctx } = chart;
    const horizontal = chart.options.indexAxis === "y";
    ctx.save();
    ctx.font = "500 10.5px Poppins, system-ui, sans-serif";
    ctx.fillStyle = COR.texto;
    chart.data.datasets.forEach((ds, i) => {
      const meta = chart.getDatasetMeta(i);
      if (meta.hidden || ds.semRotulo) return;
      meta.data.forEach((el, j) => {
        const v = ds.data[j];
        if (v == null || v === 0) return;
        const t = opts.formatar(v);
        if (horizontal) { ctx.textAlign = "left"; ctx.textBaseline = "middle"; ctx.fillText(t, el.x + 4, el.y); }
        else { ctx.textAlign = "center"; ctx.textBaseline = "bottom"; ctx.fillText(t, el.x, el.y - 3); }
      });
    });
    ctx.restore();
  },
};
C.register(rotulosBarras);

function tela(el, classe = "") {
  const box = document.createElement("div");
  box.className = `grafico ${classe}`;
  const cv = document.createElement("canvas");
  box.append(cv);
  el.append(box);
  return cv;
}

const eixo = (extra = {}) => ({ grid: { color: COR.grade, drawTicks: false }, border: { display: false },
  ticks: { padding: 6 }, ...extra });
const semGrade = (extra = {}) => ({ grid: { display: false }, border: { color: COR.grade }, ...extra });

function barraBase(cor) {
  return { backgroundColor: cor, borderRadius: { topLeft: 4, topRight: 4, bottomLeft: 0, bottomRight: 0 },
    borderSkipped: "start", maxBarThickness: 24, categoryPercentage: 0.8, barPercentage: 0.9 };
}

export function cartao(el, { titulo, valor, nota = "" }) {
  const c = document.createElement("div");
  c.className = "cartao kpi";
  c.innerHTML = `<h3></h3><div class="valor"></div><div class="nota"></div>`;
  el.append(c);
  const pintar = (x) => {
    c.querySelector("h3").textContent = x.titulo;
    c.querySelector(".valor").textContent = x.valor;
    c.querySelector(".nota").textContent = x.nota || "";
  };
  pintar({ titulo, valor, nota });
  return { atualizar: pintar, el: c };
}

export function painelCartao(el, titulo, extraHtml = "") {
  const c = document.createElement("div");
  c.className = "cartao";
  c.innerHTML = `<div class="titulo-linha"><h3>${titulo}</h3><span class="extra">${extraHtml}</span></div>`;
  el.append(c);
  return c;
}

/** Colunas de uma série. `cores` (array) permite destacar barras. */
export function barras(el, { rotulos, valores, cor = COR.c1, cores = null, formatar = compacto, classe = "",
  horizontal = false, aoClicar = null, titulo = "" }) {
  const cv = tela(el, classe);
  const ds = { label: titulo, data: valores, ...barraBase(cores || cor) };
  if (horizontal) ds.borderRadius = { topRight: 4, bottomRight: 4, topLeft: 0, bottomLeft: 0 };
  const ch = new C(cv, {
    type: "bar",
    data: { labels: rotulos, datasets: [ds] },
    options: {
      indexAxis: horizontal ? "y" : "x",
      layout: { padding: { top: 16, right: horizontal ? 48 : 4 } },
      scales: horizontal
        ? { x: eixo({ display: false, beginAtZero: true }), y: semGrade({ ticks: { autoSkip: false } }) }
        : { y: eixo({ beginAtZero: true, ticks: { callback: (v) => compacto(v), maxTicksLimit: 5 } }), x: semGrade() },
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (c) => ` ${num(c.parsed[horizontal ? "x" : "y"], c.parsed[horizontal ? "x" : "y"] < 100 ? 1 : 0)}` } },
        rotulosBarras: { ativo: rotulos.length <= 13 || horizontal, formatar },
      },
      onClick: aoClicar ? (_e, els) => { if (els[0]) aoClicar(els[0].index); } : undefined,
      onHover: aoClicar ? (e, els) => { e.native.target.style.cursor = els[0] ? "pointer" : ""; } : undefined,
    },
  });
  return {
    atualizar({ rotulos: r, valores: v, cores: cs }) {
      ch.data.labels = r; ch.data.datasets[0].data = v;
      if (cs) ch.data.datasets[0].backgroundColor = cs;
      ch.options.plugins.rotulosBarras.ativo = r.length <= 13 || horizontal;
      ch.update();
    },
    destruir: () => ch.destroy(),
  };
}

/** Barras agrupadas ou empilhadas, várias séries com legenda. */
export function barrasSeries(el, { rotulos, series, empilhado = false, horizontal = false, formatar = compacto,
  classe = "", rotular = false, eixoValor = {} }) {
  const cv = tela(el, classe);
  const mk = (s) => ({ label: s.nome, data: s.valores, ...barraBase(s.cor),
    borderRadius: empilhado ? 0 : barraBase().borderRadius, borderColor: "#FFFBF0", borderWidth: empilhado ? { top: 2 } : 0,
    semRotulo: !rotular });
  const ch = new C(cv, {
    type: "bar",
    data: { labels: rotulos, datasets: series.map(mk) },
    options: {
      indexAxis: horizontal ? "y" : "x",
      layout: { padding: { top: rotular ? 16 : 4, right: horizontal && rotular ? 44 : 4 } },
      scales: {
        [horizontal ? "y" : "x"]: semGrade({ stacked: empilhado }),
        [horizontal ? "x" : "y"]: eixo({ stacked: empilhado, beginAtZero: true,
          ticks: { callback: (v) => formatar(v), maxTicksLimit: 5 }, ...eixoValor }),
      },
      plugins: {
        legend: { position: "bottom" },
        tooltip: { mode: "index", intersect: false,
          callbacks: { label: (c) => ` ${c.dataset.label}: ${formatar(c.parsed[horizontal ? "x" : "y"])}` } },
        rotulosBarras: { ativo: rotular, formatar },
      },
    },
  });
  return {
    atualizar({ rotulos: r, series: s }) {
      ch.data.labels = r;
      ch.data.datasets = s.map(mk);
      ch.update();
    },
    destruir: () => ch.destroy(),
  };
}

/** Série temporal diária em eixo numérico (ms). Marcas no 1º dia de cada ano (ou mês, se curto). */
export function serieTempo(el, { x, series, formatar = compacto, classe = "", linhaMedia = null, area = false }) {
  const cv = tela(el, classe);
  const mk = (s) => ({ label: s.nome, data: s.valores.map((y, i) => ({ x: x[i], y })), borderColor: s.cor,
    backgroundColor: area ? `${s.cor}1a` : s.cor, fill: area ? "origin" : false, borderWidth: s.espessura || 2,
    pointRadius: 0, pointHoverRadius: 4, tension: 0, borderDash: s.tracejado ? [5, 4] : [], spanGaps: true,
    order: s.ordem ?? 0 });
  const marcas = (min, max) => {
    const a0 = new Date(min).getUTCFullYear(), a1 = new Date(max).getUTCFullYear();
    const t = [];
    if (a1 - a0 >= 2) { for (let a = a0; a <= a1 + 1; a++) t.push(Date.UTC(a, 0, 1)); }
    else {
      for (let a = a0; a <= a1; a++) for (let m = 0; m < 12; m += (a1 > a0 ? 3 : 1)) t.push(Date.UTC(a, m, 1));
    }
    return t.filter((v) => v >= min && v <= max).map((value) => ({ value }));
  };
  const meses = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  let mensal = false; // pontos mensais: a dica mostra "mar/2024" em vez de uma data
  const ch = new C(cv, {
    type: "line",
    data: { datasets: series.map(mk) },
    options: {
      parsing: false, normalized: true,
      interaction: { mode: "index", intersect: false },
      scales: {
        x: { type: "linear", grid: { display: false }, border: { color: COR.grade }, min: x[0], max: x[x.length - 1],
          afterBuildTicks: (ax) => { ax.ticks = marcas(ax.min, ax.max); },
          ticks: { maxRotation: 0, autoSkip: false, callback: (v) => { const d = new Date(v);
            return d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : meses[d.getUTCMonth()]; } } },
        y: eixo({ beginAtZero: true, ticks: { callback: (v) => formatar(v), maxTicksLimit: 5 } }),
      },
      plugins: {
        legend: { display: series.length > 1, position: "bottom" },
        tooltip: { callbacks: {
          title: (it) => { const d = new Date(it[0].parsed.x);
            return mensal ? `${meses[d.getUTCMonth()]}/${d.getUTCFullYear()}` : d.toLocaleDateString("pt-BR", { timeZone: "UTC" }); },
          label: (c) => ` ${c.dataset.label}: ${num(c.parsed.y, c.parsed.y < 100 ? 1 : 0)}` } },
        linhaMedia: linhaMedia,
      },
    },
    plugins: [{
      id: "linhaMedia",
      afterDatasetsDraw(chart, _a, opts) {
        if (!opts || opts.valor == null) return;
        const { ctx, chartArea: a, scales: { y } } = chart;
        const py = y.getPixelForValue(opts.valor);
        ctx.save();
        ctx.strokeStyle = COR.texto2; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
        ctx.setLineDash([]); ctx.fillStyle = COR.texto; ctx.font = "500 10.5px Poppins, sans-serif";
        ctx.textAlign = "left"; ctx.fillText(`${opts.rotulo}`, a.left + 4, py - 4);
        ctx.restore();
      },
    }],
  });
  return {
    atualizar({ x: nx, series: s, linhaMedia: lm, mensal: m = false }) {
      x = nx; mensal = m;
      ch.data.datasets = s.map(mk);
      ch.options.plugins.legend.display = s.length > 1;
      ch.options.scales.x.min = nx[0]; ch.options.scales.x.max = nx[nx.length - 1];
      ch.options.plugins.linhaMedia = lm;
      ch.update();
    },
    destruir: () => ch.destroy(),
  };
}

/** Rosca com legenda e percentuais. */
export function rosca(el, { rotulos, valores, cores, classe = "" }) {
  const cv = tela(el, classe);
  const ch = new C(cv, {
    type: "doughnut",
    data: { labels: rotulos, datasets: [{ data: valores, backgroundColor: cores, borderColor: "#FFFBF0", borderWidth: 2 }] },
    options: {
      cutout: "62%",
      plugins: {
        legend: { position: "right", labels: { generateLabels: (chart) => {
          const d = chart.data.datasets[0].data; const tot = d.reduce((a, b) => a + b, 0) || 1;
          return chart.data.labels.map((l, i) => ({ text: `${l}  ${num((d[i] / tot) * 100, 1)}%`,
            fillStyle: chart.data.datasets[0].backgroundColor[i], strokeStyle: "transparent", index: i,
            fontColor: COR.texto }));
        } } },
        tooltip: { callbacks: { label: (c) => ` ${c.label}: ${num(c.parsed)}` } },
      },
    },
  });
  return {
    atualizar({ rotulos: r, valores: v, cores: cs }) {
      ch.data.labels = r; ch.data.datasets[0].data = v;
      if (cs) ch.data.datasets[0].backgroundColor = cs;
      ch.update();
    },
    destruir: () => ch.destroy(),
  };
}
