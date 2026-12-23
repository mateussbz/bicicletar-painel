// Carregamento dos arquivos de dados (URLs relativas: o painel pode morar em /bicicletar/).
const cache = new Map();

async function json(caminho) {
  const r = await fetch(`data/${caminho}`);
  if (!r.ok) throw new Error(`Falha ao carregar ${caminho}`);
  return r.json();
}

export async function carregarIniciais() {
  const nomes = ["meta.json", "estacoes.geojson", "malha.geojson", "periodos.json", "diario.json", "estacao_mensal.json"];
  const [meta, estacoes, malha, periodos, diario, estacaoMensal] = await Promise.all(nomes.map(json));
  return { meta, estacoes, malha, periodos, diario, estacaoMensal };
}

export function carregarLazy(caminho) {
  if (!cache.has(caminho)) {
    cache.set(caminho, json(caminho).catch((e) => { cache.delete(caminho); throw e; }));
  }
  return cache.get(caminho);
}
