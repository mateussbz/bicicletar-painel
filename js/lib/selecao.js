// Regras da estação selecionada.
export function selecaoValida(estacaoId, periodos, chave) {
  if (estacaoId == null) return true;
  const p = periodos[chave];
  return Boolean(p && p.estacoes[estacaoId]);
}

export const mensagemEstacaoInativa = (nome, quando) => `${nome} ainda não operava em ${quando}.`;

/**
 * Ajuste da seleção depois de uma mudança de estado. Devolve só o que precisa mudar.
 * - período mudou e a estação não operava nele → desfaz a seleção e guarda como inativa;
 * - período mudou e a estação inativa volta a operar → restaura a seleção;
 * - o usuário escolheu outra estação → apaga o aviso antigo.
 */
export function reconciliarSelecao(s, mudou, periodos) {
  const k = `${s.modo}-${s.ano}`;
  const periodoMudou = mudou.has("modo") || mudou.has("ano");
  if (periodoMudou) {
    if (s.estacao != null && !selecaoValida(s.estacao, periodos, k)) return { estacao: null, estacaoInativa: s.estacao };
    if (s.estacao == null && s.estacaoInativa != null && selecaoValida(s.estacaoInativa, periodos, k)) {
      return { estacao: s.estacaoInativa, estacaoInativa: null };
    }
    return {};
  }
  if (mudou.has("estacao") && s.estacao != null && s.estacaoInativa != null) return { estacaoInativa: null };
  return {};
}

/** Viagens ÷ soma dos dias de operação das estações ativas no período. */
export function viagensPorEstacaoDia(periodo) {
  const dias = Object.values(periodo.estacoes).reduce((a, x) => a + x[2], 0);
  return dias ? periodo.totais.viagens / dias : 0;
}
