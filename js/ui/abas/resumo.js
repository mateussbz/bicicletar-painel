import { chave, rotulo } from "../../lib/periodo.js";
import { mediaDiariaPorAno } from "../../lib/series.js";
import { viagensPorEstacaoDia } from "../../lib/selecao.js";
import { resumoEstacao, mediaDiariaPorAnoEstacao, posicaoEstacao } from "../../lib/estacaoSel.js";
import { num, compacto, mesAno, pct } from "../../lib/formato.js";
import { cartao, barras, barrasSeries, painelCartao, COR, RAMPA_COORTE } from "../graficos.js";

const NOME_CLASSE = { A: "Muito alto", B: "Alto", C: "Médio", D: "Baixo", E: "Muito baixo" };
const mostrar = (el, sim) => { el.style.display = sim ? "" : "none"; };
const COORTES = [["2014–2016", 2014, 2016], ["2017–2020", 2017, 2020], ["2021–2023", 2021, 2023], ["2024 em diante", 2024, 9999]];

export function montar(el, { estado, dados, meta }) {
  const { periodos, diario, estacoes } = dados;
  const props = new Map(estacoes.features.map((f) => [f.properties.id, f.properties]));
  const anos = meta.cobertura.anos;
  const ultimo = anos[anos.length - 1];
  const parcial = meta.cobertura.ultimo_ano_parcial;
  const rotAno = (a) => (a === ultimo && parcial ? `${a}*` : String(a));
  const mediaAno = mediaDiariaPorAno(diario);

  const grade = document.createElement("div");
  grade.className = "kpis";
  el.append(grade);
  const k = {};
  for (const [id, t] of [["viagens", "Total de viagens"], ["vdia", "Viagens / dia"], ["vest", "Viagens / estação / dia"],
    ["est", "Estações"], ["vagas", "Vagas"], ["vpe", "Vagas / estação"], ["pmf", "Estações PMF"], ["sertel", "Estações Sertel"]]) {
    k[id] = cartao(grade, { titulo: t, valor: "" });
  }
  // Com uma estação selecionada, os indicadores do sistema dão lugar aos da estação.
  // Ficam de fora os que só fazem sentido para várias estações (estações, vagas/estação, PMF × Sertel).
  const gradeEst = document.createElement("div");
  gradeEst.className = "kpis";
  el.append(gradeEst);
  const ke = {};
  for (const id of ["viagens", "vdia", "ret", "dev", "uso", "perfil", "vagas", "patroc"]) ke[id] = cartao(gradeEst, { titulo: "", valor: "" });

  const c1 = painelCartao(el, "Média de viagens por dia, por ano");
  let casas = 0;
  const g1 = barras(c1, { rotulos: anos.map(rotAno), valores: anos.map((a) => mediaAno[a]), formatar: (v) => num(v, casas) });
  const n1 = document.createElement("p");
  n1.className = "nota-grafico";
  n1.textContent = parcial ? `* ${ultimo}: ${parcial}.` : "";
  c1.append(n1);

  const c2 = painelCartao(el, "Estações por regional e ano de entrada em operação");
  const regionais = [...new Set(estacoes.features.map((f) => f.properties.regional))]
    .sort((a, b) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")));
  const g2 = barrasSeries(c2, { rotulos: regionais.map((r) => r.replace("SR ", "SR ")), series: [], empilhado: true,
    formatar: (v) => num(v), classe: "medio" });

  function atualizarEstacao(s, id) {
    const pr = props.get(id);
    const r = resumoEstacao(periodos, chave(s), id);
    const pos = posicaoEstacao(periodos, chave(s), id);
    const nota = s.modo === "so" && s.ano === ultimo && parcial ? parcial : rotulo(s, meta);
    ke.viagens.atualizar({ titulo: "Total de viagens da estação", valor: num(r.total), nota: `retiradas + devoluções · ${nota}` });
    ke.vdia.atualizar({ titulo: "Viagens / dia", valor: num(r.porDia, 1), nota: `média em ${num(r.dias)} dias de operação` });
    ke.ret.atualizar({ titulo: "Retiradas", valor: num(r.ret), nota: "viagens que saíram da estação" });
    ke.dev.atualizar({ titulo: "Devoluções", valor: num(r.dev), nota: "viagens que chegaram à estação" });
    ke.uso.atualizar({ titulo: "Uso", valor: `${NOME_CLASSE[r.classe]} (${r.classe})`, nota: `${pos.posicao}ª de ${num(pos.total)} estações em viagens/dia` });
    ke.perfil.atualizar({ titulo: "Perfil", valor: r.perfil, nota: `saldo ${r.saldo > 0 ? "+" : ""}${pct(r.saldo, 0)} (retiradas − devoluções)` });
    ke.vagas.atualizar({ titulo: "Vagas", valor: num(pr.vagas), nota: "valor de vagas atual" });
    ke.patroc.atualizar({ titulo: "Estação", valor: pr.patrocinador, nota: `${pr.patrocinador === "PMF" ? "Prefeitura de Fortaleza" : "patrocínio Sertel"} · opera desde ${mesAno(pr.primeira_viagem.slice(0, 7))}` });

    c1.querySelector("h3").textContent = "Média de viagens por dia, por ano (retiradas + devoluções)";
    const noPeriodo = (a) => (s.modo === "so" ? a === s.ano : a <= s.ano);
    casas = 1;
    g1.atualizar({ rotulos: anos.map(rotAno), valores: mediaDiariaPorAnoEstacao(periodos, anos, id).map((v) => (v == null ? null : Math.round(v * 10) / 10)),
      cores: anos.map((a) => (noPeriodo(a) ? COR.c1 : COR.apagado)) });
  }

  function atualizar(s) {
    const sel = s.estacao != null && resumoEstacao(periodos, chave(s), s.estacao) && props.has(s.estacao) ? s.estacao : null;
    mostrar(grade, sel == null); mostrar(gradeEst, sel != null); mostrar(c2, sel == null);
    if (sel != null) { atualizarEstacao(s, sel); return; }
    c1.querySelector("h3").textContent = "Média de viagens por dia, por ano";
    casas = 0;
    const p = periodos[chave(s)];
    const t = p.totais;
    const nota = s.modo === "so" && s.ano === ultimo && parcial ? parcial : "";
    k.viagens.atualizar({ titulo: "Total de viagens", valor: num(t.viagens), nota: nota || rotulo(s, meta) });
    k.vdia.atualizar({ titulo: "Viagens / dia", valor: num(t.viagens / t.dias), nota: `média em ${num(t.dias)} dias` });
    k.vest.atualizar({ titulo: "Viagens / estação / dia", valor: num(viagensPorEstacaoDia(p), 1),
      nota: "por dia de operação de cada estação" });
    k.est.atualizar({ titulo: "Estações", valor: num(t.estacoes), nota: "com viagens no período" });
    k.vagas.atualizar({ titulo: "Vagas", valor: num(t.vagas), nota: "valores de vagas atuais" });
    k.vpe.atualizar({ titulo: "Vagas / estação", valor: num(t.vagas / t.estacoes, 1), nota: "valores de vagas atuais" });
    k.pmf.atualizar({ titulo: "Estações PMF", valor: num(t.pmf), nota: "Prefeitura de Fortaleza" });
    k.sertel.atualizar({ titulo: "Estações Sertel", valor: num(t.sertel), nota: "patrocínio Sertel" });

    const noPeriodo = (a) => (s.modo === "so" ? a === s.ano : a <= s.ano);
    g1.atualizar({ rotulos: anos.map(rotAno), valores: anos.map((a) => Math.round(mediaAno[a])),
      cores: anos.map((a) => (noPeriodo(a) ? COR.c1 : COR.apagado)) });

    const ativos = Object.keys(p.estacoes).map(Number);
    g2.atualizar({
      rotulos: regionais.map((r) => r.replace("SR ", "SR ")),
      series: COORTES.map(([nome, a0, a1], i) => ({
        nome, cor: RAMPA_COORTE[i],
        valores: regionais.map((r) => ativos.filter((id) => {
          const pr = props.get(id);
          return pr && pr.regional === r && pr.ano_inicio >= a0 && pr.ano_inicio <= a1;
        }).length),
      })).filter((x) => x.valores.some((v) => v > 0)),
    });
  }

  atualizar(estado.get());
  return { atualizar, destruir: () => { g1.destruir(); g2.destruir(); } };
}

export { compacto };
