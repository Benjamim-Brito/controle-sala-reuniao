// Datas de uma reserva recorrente, só para mostrar no calendário.
// Mesmo cálculo do backend (backend/src/utils/recorrencia.js), que
// é quem decide de verdade ao salvar.

import { addDays, fromISODate, toISODate, weekDates } from "./date";

export const TIPOS_REPETICAO = [
  { tipo: null, label: "Não se repete" },
  { tipo: "DIARIA", label: "Todo dia útil", descricao: "Segunda a sexta, no mesmo horário." },
  { tipo: "SEMANAL", label: "Toda semana", descricao: "No mesmo dia da semana." },
  { tipo: "MENSAL", label: "Todo mês", descricao: "No mesmo dia do mês." },
];

const DIAS_SEMANA_PLURAL = ["domingos", "segundas", "terças", "quartas", "quintas", "sextas", "sábados"];

/** Texto curto para mostrar numa reserva que faz parte de uma série */
export function descreverSerie(tipo, data) {
  if (tipo === "DIARIA") return "Repete todo dia útil";
  if (tipo === "SEMANAL" && data) return `Repete toda semana (${DIAS_SEMANA_PLURAL[fromISODate(data).getDay()]})`;
  if (tipo === "SEMANAL") return "Repete toda semana";
  if (tipo === "MENSAL" && data) return `Repete todo mês (dia ${Number(data.slice(8, 10))})`;
  if (tipo === "MENSAL") return "Repete todo mês";
  return "";
}

/** Limite de 1 ano, igual ao backend */
export function dataLimite(inicio) {
  return addDays(inicio, 366);
}

function addMonths(iso, meses) {
  const d = fromISODate(iso);
  const dia = d.getDate();
  const alvo = new Date(d.getFullYear(), d.getMonth() + meses, 1);
  const ultimo = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  return toISODate(new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(dia, ultimo)));
}

function fimDoAno(iso) {
  return `${iso.slice(0, 4)}-12-31`;
}

/** Atalhos de "até quando" para cada tipo */
export function atalhosAte(tipo, inicio) {
  if (!inicio) return [];
  const sexta = weekDates(inicio)[4];
  const opcoes = {
    DIARIA: [
      { label: "Esta semana", ate: sexta < inicio ? inicio : sexta },
      { label: "2 semanas", ate: addDays(sexta < inicio ? addDays(sexta, 7) : sexta, 7) },
      { label: "1 mês", ate: addMonths(inicio, 1) },
    ],
    SEMANAL: [
      { label: "1 mês", ate: addMonths(inicio, 1) },
      { label: "3 meses", ate: addMonths(inicio, 3) },
      { label: "6 meses", ate: addMonths(inicio, 6) },
      { label: "Fim do ano", ate: fimDoAno(inicio) },
    ],
    MENSAL: [
      { label: "6 meses", ate: addMonths(inicio, 5) },
      { label: "Fim do ano", ate: fimDoAno(inicio) },
      { label: "1 ano", ate: addMonths(inicio, 11) },
    ],
  };
  return (opcoes[tipo] || []).filter((o) => o.ate >= inicio && o.ate <= dataLimite(inicio));
}

/** "Até" sugerido ao escolher o tipo */
export function ateSugerido(tipo, inicio) {
  const atalhos = atalhosAte(tipo, inicio);
  if (tipo === "MENSAL") {
    // Em novembro/dezembro, "fim do ano" daria só 1 ou 2 datas: usa 1 ano
    const fim = fimDoAno(inicio);
    return inicio.slice(5, 7) >= "11" ? addMonths(inicio, 11) : fim;
  }
  return atalhos[0]?.ate || inicio;
}

function ultimoDiaDoMes(ano, mes) {
  return new Date(ano, mes + 1, 0).getDate();
}

/** Datas ("AAAA-MM-DD") da série, em ordem. A primeira é sempre a escolhida. */
export function gerarDatas(inicio, tipo, ate) {
  const datas = [];
  if (!inicio || !tipo || !ate || ate < inicio) return datas;

  if (tipo === "DIARIA") {
    for (let atual = inicio; atual <= ate; atual = addDays(atual, 1)) {
      const dia = fromISODate(atual).getDay();
      if (atual === inicio || (dia !== 0 && dia !== 6)) datas.push(atual);
    }
  }

  if (tipo === "SEMANAL") {
    for (let atual = inicio; atual <= ate; atual = addDays(atual, 7)) datas.push(atual);
  }

  if (tipo === "MENSAL") {
    const primeiro = fromISODate(inicio);
    const dia = primeiro.getDate();
    for (let i = 0; ; i++) {
      const ref = new Date(primeiro.getFullYear(), primeiro.getMonth() + i, 1);
      const atual = toISODate(
        new Date(ref.getFullYear(), ref.getMonth(), Math.min(dia, ultimoDiaDoMes(ref.getFullYear(), ref.getMonth())))
      );
      if (atual > ate) break;
      datas.push(atual);
    }
  }

  return datas;
}
