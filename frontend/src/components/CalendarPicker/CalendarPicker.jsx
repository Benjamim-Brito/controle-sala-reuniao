import { ChevronLeft, ChevronRight } from "lucide-react";
import { fromISODate, todayISO } from "../../utils/date";
import { diasDaGrade, inicioDoMes, somarMeses } from "../../utils/calendario";
import "./CalendarPicker.css";

const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];
const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];

const COR_EMPRESA = { GREEN: "green", MV: "mv", EXTERNO: "externo" };

const TITULO_MARCA = {
  serie: "Faz parte da repetição. Clique para tirar esta data.",
  ocupada: "Horário ocupado nesta data: ela será pulada.",
  passada: "Esse horário já passou nesta data.",
  excluida: "Data tirada da repetição. Clique para incluir de novo.",
};

/**
 * Calendário mensal para escolher a data da reserva.
 *
 * marcas: { "AAAA-MM-DD": "serie" | "ocupada" | "passada" | "excluida" }
 *   datas de uma repetição. Clicar numa delas (exceto a primeira) chama onToggle.
 * reservasPorDia: { "AAAA-MM-DD": [reservas] } para os pontinhos de ocupação.
 */
export default function CalendarPicker({
  value,
  mes,
  onMesChange,
  onSelect,
  onToggle,
  min,
  marcas = {},
  reservasPorDia = {},
  bloqueado = false,
}) {
  const hoje = todayISO();
  const dias = diasDaGrade(mes);
  const mesAtual = mes.slice(0, 7);
  const [ano, mesNumero] = mes.split("-").map(Number);

  function clicar(iso) {
    if (marcas[iso] && iso !== value && onToggle) {
      onToggle(iso);
      return;
    }
    if (bloqueado || (min && iso < min)) return;
    onSelect?.(iso);
    if (iso.slice(0, 7) !== mesAtual) onMesChange?.(inicioDoMes(iso));
  }

  return (
    <div className={`gp-cal ${bloqueado ? "is-locked" : ""}`}>
      <div className="gp-cal-head">
        <button
          type="button"
          className="gp-cal-nav"
          onClick={() => onMesChange(somarMeses(mes, -1))}
          aria-label="Mês anterior"
        >
          <ChevronLeft size={16} />
        </button>
        <div className="gp-cal-title">
          <strong>{MESES[mesNumero - 1]}</strong> <span>{ano}</span>
        </div>
        <button
          type="button"
          className="gp-cal-nav"
          onClick={() => onMesChange(somarMeses(mes, 1))}
          aria-label="Próximo mês"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="gp-cal-grid" role="grid">
        {DIAS.map((d, i) => (
          <span key={i} className={`gp-cal-dow ${i === 0 || i === 6 ? "is-weekend" : ""}`}>
            {d}
          </span>
        ))}

        {dias.map((iso) => {
          const marca = marcas[iso];
          const fora = iso.slice(0, 7) !== mesAtual;
          const passado = min && iso < min;
          const selecionado = iso === value;
          const diaSemana = fromISODate(iso).getDay();
          const ativas = (reservasPorDia[iso] || []).filter((r) => r.status === "AGENDADA");
          const clicavel = (marca && !selecionado && onToggle) || (!bloqueado && !passado);

          const classes = [
            "gp-cal-day",
            fora && "is-outside",
            passado && "is-past",
            iso === hoje && "is-today",
            selecionado && "is-selected",
            (diaSemana === 0 || diaSemana === 6) && "is-weekend",
            marca && `is-${marca}`,
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={iso}
              type="button"
              className={classes}
              onClick={() => clicar(iso)}
              disabled={!clicavel}
              aria-pressed={selecionado}
              aria-label={`${Number(iso.slice(8))} de ${MESES[Number(iso.slice(5, 7)) - 1]}`}
              title={selecionado ? "Data escolhida" : TITULO_MARCA[marca]}
            >
              <span className="gp-cal-num">{Number(iso.slice(8))}</span>
              {ativas.length > 0 && (
                <span className="gp-cal-dots" aria-hidden="true">
                  {ativas.slice(0, 3).map((r) => (
                    <i key={r.id} className={`gp-cal-dot gp-cal-dot-${COR_EMPRESA[r.empresa] || "externo"}`} />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="gp-cal-foot">
        {Object.keys(marcas).length > 0 ? (
          <>
            <span className="gp-cal-key"><i className="gp-cal-key-serie" /> Repetição</span>
            <span className="gp-cal-key"><i className="gp-cal-key-ocupada" /> Ocupada</span>
            <span className="gp-cal-key"><i className="gp-cal-key-excluida" /> Tirada</span>
          </>
        ) : (
          <>
            <span className="gp-cal-key"><i className="gp-cal-dot gp-cal-dot-green" /> Green</span>
            <span className="gp-cal-key"><i className="gp-cal-dot gp-cal-dot-mv" /> MV</span>
            <span className="gp-cal-key"><i className="gp-cal-dot gp-cal-dot-externo" /> Externo</span>
          </>
        )}
        {value && value.slice(0, 7) !== mesAtual && (
          <button type="button" className="gp-cal-back" onClick={() => onMesChange(inicioDoMes(value))}>
            Voltar à data escolhida
          </button>
        )}
        {(!value || value.slice(0, 7) === mesAtual) && hoje.slice(0, 7) !== mesAtual && (
          <button type="button" className="gp-cal-back" onClick={() => onMesChange(inicioDoMes(hoje))}>
            Hoje
          </button>
        )}
      </div>
    </div>
  );
}
