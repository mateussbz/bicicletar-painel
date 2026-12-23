// Regras de período ("até X" / "só X"), iguais às do pipeline (bicipipe/periodos.py).
import { MESES } from "./formato.js";

const D = (iso) => new Date(`${iso}T00:00:00Z`);
const ultimoAno = (meta) => meta.cobertura.anos[meta.cobertura.anos.length - 1];

export const chave = ({ modo, ano }) => `${modo}-${ano}`;

export function intervalo({ modo, ano }, meta) {
  const ini = D(meta.cobertura.inicio), fimCob = D(meta.cobertura.fim);
  const fimAno = D(`${ano}-12-31`), iniAno = D(`${ano}-01-01`);
  return {
    inicio: modo === "ate" ? ini : new Date(Math.max(iniAno, ini)),
    fim: new Date(Math.min(fimAno, fimCob)),
  };
}

export function rotuloAno(ano, meta) {
  const p = meta.cobertura.ultimo_ano_parcial;
  return ano === ultimoAno(meta) && p ? `${ano} (${p})` : String(ano);
}

export function rotulo({ modo, ano }, meta) {
  if (modo === "ate") return ano === ultimoAno(meta) ? "Todo o período" : `Até ${ano}`;
  return `Só ${rotuloAno(ano, meta)}`;
}

const mes = (d) => `${MESES[d.getUTCMonth()]}/${d.getUTCFullYear()}`;

function rotuloFaixa(a, b) {
  const anoCheio = a.getUTCMonth() === 0 && a.getUTCDate() === 1 && b.getUTCMonth() === 11
    && b.getUTCDate() === 31 && a.getUTCFullYear() === b.getUTCFullYear();
  if (anoCheio) return String(a.getUTCFullYear());
  return mes(a) === mes(b) ? mes(a) : `${mes(a)}–${mes(b)}`;
}

function sobreposicoes(periodo, meta) {
  const { inicio, fim } = intervalo(periodo, meta);
  return meta.sem_brutos
    .map(([a, b]) => [new Date(Math.max(D(a), inicio)), new Date(Math.min(D(b), fim))])
    .filter(([a, b]) => a <= b);
}

export const lacunasBrutos = (periodo, meta) =>
  sobreposicoes(periodo, meta).map(([a, b]) => rotuloFaixa(a, b));

export function periodoSemBrutos(periodo, meta) {
  const { inicio, fim } = intervalo(periodo, meta);
  const dias = (fim - inicio) / 864e5 + 1;
  const cobertos = sobreposicoes(periodo, meta).reduce((s, [a, b]) => s + (b - a) / 864e5 + 1, 0);
  return cobertos >= dias;
}

export const estadoInicial = (meta) => ({ modo: "ate", ano: ultimoAno(meta), estacao: null, aba: "resumo" });
