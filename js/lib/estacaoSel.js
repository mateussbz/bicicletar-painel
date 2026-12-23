// Números de UMA estação (a selecionada no mapa). "Viagens" da estação = retiradas + devoluções,
// o mesmo critério da classificação. Não há série diária por estação: o que é diário vira mensal.
const DIA = 864e5;
const D = (iso) => new Date(`${iso}T00:00:00Z`);

export function resumoEstacao(periodos, k, id) {
  const l = periodos[k]?.estacoes[id];
  if (!l) return null;
  const [ret, dev, dias, classe, perfil] = l;
  const total = ret + dev;
  return { ret, dev, total, dias, porDia: dias ? total / dias : 0, classe, perfil, saldo: total ? (ret - dev) / total : 0 };
}

export const mediaDiariaPorAnoEstacao = (periodos, anos, id) =>
  anos.map((a) => resumoEstacao(periodos, `so-${a}`, id)?.porDia ?? null);

export function posicaoEstacao(periodos, k, id) {
  const est = periodos[k]?.estacoes;
  if (!est || !est[id]) return null;
  const taxa = ([r, d, dias]) => (dias ? (r + d) / dias : 0);
  const minha = taxa(est[id]);
  const vals = Object.values(est);
  return { posicao: 1 + vals.filter((l) => taxa(l) > minha).length, total: vals.length };
}

const mesDentro = (mm, { inicio, fim }) => {
  const [a, m] = mm.split("-").map(Number);
  const d = Date.UTC(a, m - 1, 1);
  return d >= Date.UTC(inicio.getUTCFullYear(), inicio.getUTCMonth(), 1) && d <= fim.getTime();
};

export function serieMensalEstacao(estacaoMensal, id, iv) {
  const e = estacaoMensal.estacoes[id];
  const meses = [], valores = [];
  estacaoMensal.meses.forEach((mm, i) => {
    if (!mesDentro(mm, iv)) return;
    meses.push(mm);
    valores.push(e ? (e.ret[i] || 0) + (e.dev[i] || 0) : 0);
  });
  return { meses, valores };
}

/** Dias entre a e b (inclusive), ou 0. */
const diasEntre = (a, b) => (b < a ? 0 : Math.round((b - a) / DIA) + 1);

export function mediaPorMesEstacao(estacaoMensal, id, iv, primeiraViagem) {
  const e = estacaoMensal.estacoes[id];
  const soma = Array(12).fill(0), dias = Array(12).fill(0);
  const ini = new Date(Math.max(iv.inicio, D(primeiraViagem)));
  estacaoMensal.meses.forEach((mm, i) => {
    if (!mesDentro(mm, iv)) return;
    const [a, m] = mm.split("-").map(Number);
    const n = diasEntre(new Date(Math.max(Date.UTC(a, m - 1, 1), ini)), new Date(Math.min(Date.UTC(a, m, 0), iv.fim)));
    if (!n) return;
    soma[m - 1] += e ? (e.ret[i] || 0) + (e.dev[i] || 0) : 0;
    dias[m - 1] += n;
  });
  return soma.map((s, k) => (dias[k] ? s / dias[k] : null));
}

export function mediaPorDowEstacao(estacaoDow, id, anos, iv, primeiraViagem) {
  const e = estacaoDow[id] || {};
  const soma = Array(7).fill(0), cont = Array(7).fill(0);
  for (const a of anos) {
    const x = e[a];
    if (x) for (let d = 0; d < 7; d++) soma[d] += (x.ret[d] || 0) + (x.dev[d] || 0);
  }
  const ini = Math.max(iv.inicio, D(primeiraViagem));
  for (let t = ini; t <= iv.fim.getTime(); t += DIA) cont[new Date(t).getUTCDay()] += 1;
  return soma.map((s, d) => (cont[d] ? s / cont[d] : null));
}
