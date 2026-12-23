// Pares origem–destino: linhas [o, d, viagens, duracao_media].
export function combinarAnos(arquivosPorAno, anos) {
  const acc = new Map();
  for (const ano of anos) {
    for (const [o, d, v, dur] of arquivosPorAno[ano] || []) {
      const k = `${o}-${d}`;
      const x = acc.get(k) || [o, d, 0, 0];
      x[2] += v; x[3] += v * dur;
      acc.set(k, x);
    }
  }
  return [...acc.values()].map(([o, d, v, p]) => [o, d, v, v ? p / v : 0]);
}

export function filtrarPares(rows, { origem = null, destino = null, estacoesPermitidas = null } = {}) {
  return rows.filter(([o, d]) => (origem == null || o === origem) && (destino == null || d === destino)
    && (!estacoesPermitidas || estacoesPermitidas.has(o) || estacoesPermitidas.has(d)));
}

export const topPares = (rows, n = 15) => [...rows].sort((a, b) => b[2] - a[2]).slice(0, n);

export function totaisPorEstacao(rows) {
  const ret = new Map(), dev = new Map();
  for (const [o, d, v] of rows) {
    ret.set(o, (ret.get(o) || 0) + v);
    dev.set(d, (dev.get(d) || 0) + v);
  }
  return { ret, dev };
}

export function histogramaDuracao(rows, faixa = 10, max = 120) {
  const n = Math.floor(max / faixa) + 1;
  const h = Array(n).fill(0);
  let total = 0;
  for (const [, , v, dur] of rows) {
    h[Math.min(n - 1, Math.floor(dur / faixa))] += v;
    total += v;
  }
  return h.map((x) => (total ? x / total : 0));
}

// Retiradas/devoluções por estação somando vários dias da semana (0 = dom) — estacao_dow.json: {id: {ano: {ret[7], dev[7]}}}.
export function retDevPorDow(dowArq, anos, dias) {
  const ret = new Map(), dev = new Map();
  for (const [id, porAno] of Object.entries(dowArq)) {
    for (const a of anos) {
      const x = porAno[a]; if (!x) continue;
      for (const k of dias) {
        ret.set(+id, (ret.get(+id) || 0) + x.ret[k]); dev.set(+id, (dev.get(+id) || 0) + x.dev[k]);
      }
    }
  }
  return { ret, dev };
}

// Idem somando vários meses (1–12) — estacao_mensal.json: {meses: ["AAAA-MM"], estacoes: {id: {ret[], dev[]}}}.
export function retDevPorMes(estacaoMensal, anos, meses) {
  const ret = new Map(), dev = new Map();
  estacaoMensal.meses.forEach((mm, i) => {
    const [a, m] = mm.split("-").map(Number);
    if (!anos.includes(a) || !meses.includes(m)) return;
    for (const [id, x] of Object.entries(estacaoMensal.estacoes)) {
      ret.set(+id, (ret.get(+id) || 0) + x.ret[i]); dev.set(+id, (dev.get(+id) || 0) + x.dev[i]);
    }
  });
  return { ret, dev };
}
