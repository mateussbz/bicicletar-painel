// Cubos de dados detalhados: {campos, dicionario, linhas}.
export function decodificar({ campos, dicionario, linhas }) {
  return linhas.map((l) => Object.fromEntries(
    campos.map((c, i) => [c, dicionario[c] ? dicionario[c][l[i]] : l[i]])));
}

const CAMPO = { anos: "ano", meses: "mes", dows: "dow", periodos: "periodo", meios: "meio",
  tiposBike: "tipo_bike", regionais: "regional", sexos: "sexo" };

export function filtrar(linhas, filtros) {
  const ativos = Object.entries(filtros)
    .filter(([, v]) => v && v.length)
    .map(([k, v]) => [CAMPO[k] || k, new Set(v)]);
  return linhas.filter((l) => ativos.every(([c, s]) => s.has(l[c])));
}

export function somarPor(linhas, campo) {
  const m = new Map();
  for (const l of linhas) {
    const x = m.get(l[campo]) || { n: 0, soma_dur: 0 };
    x.n += l.n; x.soma_dur += l.soma_dur || 0;
    m.set(l[campo], x);
  }
  return m;
}
