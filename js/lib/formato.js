// Formatação de números e datas em pt-BR.
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function num(n, casas = 0) {
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas })
    .format(n);
}

export function compacto(n) {
  const a = Math.abs(n);
  if (a >= 1e6) return `${num(n / 1e6, 1)} mi`;
  if (a >= 1e3) return `${num(n / 1e3, 1)} mil`;
  return num(n);
}

export function mesAno(aaaamm) {
  const [a, m] = aaaamm.split("-").map(Number);
  return `${MESES[m - 1]}/${a}`;
}

export function pct(x, casas = 1) {
  return `${num(x * 100, casas)}%`;
}

export { MESES };
