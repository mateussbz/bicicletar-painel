// Seleção dos filtros locais: cada filtro é uma lista de valores (texto) ou null (= todos).
// Lista vazia nunca circula: desmarcar a última opção volta a null.

/** Clique numa opção. Em "Uma", troca a escolha; em "Várias", liga/desliga mantendo a ordem dos cliques. */
export function alternar(atual, valor, varias) {
  const v = String(valor);
  const lista = atual || [];
  if (!varias) return lista.length === 1 && lista[0] === v ? null : [v];
  const nova = lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v];
  return nova.length ? nova : null;
}

/** Volta de "Várias" para "Uma": fica a última opção marcada. */
export const paraUma = (lista) => (lista && lista.length ? [lista[lista.length - 1]] : null);

/** O valor passa pelo filtro? (null = sem filtro) */
export const aceita = (lista, v) => !lista || lista.includes(String(v));

/** Texto da etiqueta: até 3 itens por extenso; acima disso, a contagem. */
export const resumo = (textos, plural) => (textos.length <= 3 ? textos.join(", ") : `${textos.length} ${plural}`);

/** Para busca: minúsculas e sem acento. */
export const normalizar = (t) => String(t).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Cópia da lista na ordem em que as opções aparecem (para as etiquetas), sem mexer na ordem dos cliques. */
export function naOrdem(lista, opcoes) {
  const pos = (v) => opcoes.findIndex(([x]) => String(x) === v);
  return [...lista].sort((a, b) => pos(a) - pos(b));
}
