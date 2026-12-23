// Séries diárias de viagens (diario.json = {inicio, viagens[]}, um valor por dia).
import { MESES } from "./formato.js";
import { intervalo } from "./periodo.js";

const DIA = 864e5;
const D = (iso) => new Date(`${iso}T00:00:00Z`);
const idx = (diario, data) => Math.round((data - D(diario.inicio)) / DIA);

export function fatiar(diario, { inicio, fim }) {
  const a = Math.max(0, idx(diario, inicio));
  const b = Math.min(diario.viagens.length - 1, idx(diario, fim));
  const v = diario.viagens.slice(a, b + 1);
  const ini0 = D(diario.inicio).getTime();
  const datas = v.map((_, i) => new Date(ini0 + (a + i) * DIA));
  const base = diario.viagens.slice(0, a).reduce((s, x) => s + x, 0);
  return { datas, v, base };
}

function mediaPor(fatia, chaveDe, n) {
  const soma = Array(n).fill(0), cont = Array(n).fill(0);
  fatia.datas.forEach((d, i) => { const k = chaveDe(d); soma[k] += fatia.v[i]; cont[k] += 1; });
  return soma.map((s, k) => (cont[k] ? s / cont[k] : null));
}

export const mediaPorDiaSemana = (f) => mediaPor(f, (d) => d.getUTCDay(), 7);
export const mediaPorMes = (f) => mediaPor(f, (d) => d.getUTCMonth(), 12);

export function acumulado(f) {
  let s = f.base;
  return f.v.map((x) => (s += x));
}

export function mediaMovel(v, janela = 30) {
  let s = 0;
  return v.map((x, i) => {
    s += x;
    if (i >= janela) s -= v[i - janela];
    return i >= janela - 1 ? s / janela : null;
  });
}

export function mediaDiariaPorAno(diario) {
  const soma = {}, cont = {};
  const ini0 = D(diario.inicio).getTime();
  diario.viagens.forEach((x, i) => {
    const a = new Date(ini0 + i * DIA).getUTCFullYear();
    soma[a] = (soma[a] || 0) + x; cont[a] = (cont[a] || 0) + 1;
  });
  return Object.fromEntries(Object.keys(soma).map((a) => [a, soma[a] / cont[a]]));
}

const media = (v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null);

export function variacao(diario, periodo, meta) {
  const atual = intervalo({ modo: "so", ano: periodo.ano }, meta);
  const umAno = (d) => new Date(Date.UTC(d.getUTCFullYear() - 1, d.getUTCMonth(), d.getUTCDate()));
  const ant = { inicio: umAno(atual.inicio), fim: umAno(atual.fim) };
  if (ant.inicio < D(meta.cobertura.inicio)) return null;
  const mAtual = media(fatiar(diario, atual).v), mAnt = media(fatiar(diario, ant).v);
  if (!mAnt) return null;
  const a = ant.inicio, b = ant.fim;
  const anoCheio = a.getUTCMonth() === 0 && a.getUTCDate() === 1 && b.getUTCMonth() === 11 && b.getUTCDate() === 31;
  const base = anoCheio ? String(a.getUTCFullYear())
    : `${MESES[a.getUTCMonth()]}–${MESES[b.getUTCMonth()]}/${b.getUTCFullYear()}`;
  return { valor: mAtual / mAnt - 1, base };
}
