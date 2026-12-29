// Ajudantes da grade do calendário (CalendarPicker).

import { fromISODate, toISODate } from "./date";

/** Primeiro dia do mês ("2027-01-30" -> "2027-01-01") */
export function inicioDoMes(iso) {
  return `${iso.slice(0, 7)}-01`;
}

export function somarMeses(isoInicioMes, meses) {
  const d = fromISODate(isoInicioMes);
  return toISODate(new Date(d.getFullYear(), d.getMonth() + meses, 1));
}

/** As 6 semanas (42 dias) que aparecem na grade do mês, começando no domingo */
export function diasDaGrade(isoInicioMes) {
  const primeiro = fromISODate(isoInicioMes);
  const inicio = new Date(primeiro);
  inicio.setDate(1 - primeiro.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicio);
    d.setDate(inicio.getDate() + i);
    return toISODate(d);
  });
}
