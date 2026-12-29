import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { fromISODate, todayISO } from "../../utils/date";
import { diasDaGrade, inicioDoMes, somarMeses } from "../../utils/calendario";
import { feriadoDe, feriadosDoAno, nomeFeriado } from "../../utils/feriados";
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

/** Grade de um mês. compacta = visão do ano (sem dias de outros meses). */
function GradeDoMes({ mes, value, min, marcas, reservasPorDia, bloqueado, onClicar, onToggle, compacta = false }) {
  const hoje = todayISO();
  const mesAtual = mes.slice(0, 7);

  return (
    <div className={`gp-cal-grid ${compacta ? "is-compact" : ""}`} role="grid">
      {DIAS.map((d, i) => (
        <span key={i} className={`gp-cal-dow ${i === 0 || i === 6 ? "is-weekend" : ""}`}>
          {d}
        </span>
      ))}

      {diasDaGrade(mes).map((iso) => {
        const fora = iso.slice(0, 7) !== mesAtual;
        if (compacta && fora) return <span key={iso} className="gp-cal-vazio" aria-hidden="true" />;

        const marca = marcas[iso];
        const passado = min && iso < min;
        const selecionado = iso === value;
        const diaSemana = fromISODate(iso).getDay();
        const ativas = (reservasPorDia[iso] || []).filter((r) => r.status === "AGENDADA");
        const feriado = feriadoDe(iso);
        const clicavel = (marca && !selecionado && onToggle) || (!bloqueado && !passado);

        const classes = [
          "gp-cal-day",
          fora && "is-outside",
          passado && "is-past",
          iso === hoje && "is-today",
          selecionado && "is-selected",
          (diaSemana === 0 || diaSemana === 6) && "is-weekend",
          feriado && "is-feriado",
          marca && `is-${marca}`,
        ]
          .filter(Boolean)
          .join(" ");

        const titulo = [
          feriado && `Feriado: ${nomeFeriado(feriado)}`,
          selecionado ? "Data escolhida" : TITULO_MARCA[marca],
        ]
          .filter(Boolean)
          .join(" · ");

        return (
          <button
            key={iso}
            type="button"
            className={classes}
            onClick={() => onClicar(iso)}
            disabled={!clicavel}
            aria-pressed={selecionado}
            aria-label={`${Number(iso.slice(8))} de ${MESES[Number(iso.slice(5, 7)) - 1]}${feriado ? `, feriado: ${feriado.nome}` : ""}`}
            title={titulo || undefined}
          >
            <span className="gp-cal-num">{Number(iso.slice(8))}</span>
            {!compacta && ativas.length > 0 && (
              <span className="gp-cal-dots" aria-hidden="true">
                {ativas.slice(0, 3).map((r) => (
                  <i key={r.id} className={`gp-cal-dot gp-cal-dot-${COR_EMPRESA[r.empresa] || "externo"}`} />
                ))}
              </span>
            )}
            {compacta && ativas.length > 0 && <i className="gp-cal-ocupado" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Calendário para escolher a data da reserva.
 *
 * Mostra um mês; com o botão de expandir mostra o ano inteiro.
 * marcas: { "AAAA-MM-DD": "serie" | "ocupada" | "passada" | "excluida" }
 *   datas de uma repetição. Clicar numa delas (exceto a primeira) chama onToggle.
 * reservasPorDia: { "AAAA-MM-DD": [reservas] } para os pontinhos de ocupação.
 * Feriados nacionais aparecem marcados, mas não bloqueiam a escolha.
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
  expandido = false,
  onExpandir,
}) {
  const hoje = todayISO();
  const mesAtual = mes.slice(0, 7);
  const [ano, mesNumero] = mes.split("-").map(Number);
  const temMarcas = Object.keys(marcas).length > 0;

  function clicar(iso) {
    if (marcas[iso] && iso !== value && onToggle) {
      onToggle(iso);
      return;
    }
    if (bloqueado || (min && iso < min)) return;
    onSelect?.(iso);
    if (!expandido && iso.slice(0, 7) !== mesAtual) onMesChange?.(inicioDoMes(iso));
  }

  const props = { value, min, marcas, reservasPorDia, bloqueado, onClicar: clicar, onToggle };

  // Feriados do período visível, para a lista abaixo da grade
  const feriadosVisiveis = Object.entries(feriadosDoAno(ano))
    .filter(([iso]) => expandido || iso.slice(0, 7) === mesAtual)
    .sort(([a], [b]) => a.localeCompare(b));

  const mesesDoAno = Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}-01`);

  return (
    <div className={`gp-cal ${bloqueado ? "is-locked" : ""} ${expandido ? "is-expanded" : ""}`}>
      <div className="gp-cal-head">
        <button
          type="button"
          className="gp-cal-nav"
          onClick={() => onMesChange(somarMeses(mes, expandido ? -12 : -1))}
          aria-label={expandido ? "Ano anterior" : "Mês anterior"}
        >
          <ChevronLeft size={16} />
        </button>
        <div className="gp-cal-title">
          {expandido ? (
            <strong>{ano}</strong>
          ) : (
            <>
              <strong>{MESES[mesNumero - 1]}</strong> <span>{ano}</span>
            </>
          )}
        </div>
        <button
          type="button"
          className="gp-cal-nav"
          onClick={() => onMesChange(somarMeses(mes, expandido ? 12 : 1))}
          aria-label={expandido ? "Próximo ano" : "Próximo mês"}
        >
          <ChevronRight size={16} />
        </button>
        {onExpandir && (
          <button
            type="button"
            className="gp-cal-expand"
            onClick={() => onExpandir(!expandido)}
            aria-pressed={expandido}
            title={expandido ? "Voltar a ver um mês" : "Ver o ano inteiro"}
          >
            {expandido ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{expandido ? "Ver mês" : "Ver ano"}</span>
          </button>
        )}
      </div>

      {expandido ? (
        <div className="gp-cal-year">
          {mesesDoAno.map((m) => (
            <div key={m} className={`gp-cal-month ${value?.slice(0, 7) === m.slice(0, 7) ? "is-current" : ""}`}>
              <button
                type="button"
                className="gp-cal-month-name"
                onClick={() => {
                  onMesChange(m);
                  onExpandir(false);
                }}
                title="Abrir este mês"
              >
                {MESES[Number(m.slice(5, 7)) - 1]}
              </button>
              <GradeDoMes mes={m} compacta {...props} />
            </div>
          ))}
        </div>
      ) : (
        <GradeDoMes mes={mes} {...props} />
      )}

      {feriadosVisiveis.length > 0 && (
        <ul className="gp-cal-feriados" aria-label="Feriados">
          {feriadosVisiveis.map(([iso, f]) => (
            <li key={iso}>
              <i className="gp-cal-key-feriado" aria-hidden="true" />
              <strong>{iso.slice(8)}/{iso.slice(5, 7)}</strong> {nomeFeriado(f)}
            </li>
          ))}
        </ul>
      )}

      <div className="gp-cal-foot">
        {temMarcas ? (
          <>
            <span className="gp-cal-key"><i className="gp-cal-key-serie" /> Repetição</span>
            <span className="gp-cal-key"><i className="gp-cal-key-ocupada" /> Ocupada</span>
            <span className="gp-cal-key"><i className="gp-cal-key-excluida" /> Tirada</span>
          </>
        ) : expandido ? (
          <span className="gp-cal-key"><i className="gp-cal-ocupado gp-cal-ocupado-key" /> Dia com reserva</span>
        ) : (
          <>
            <span className="gp-cal-key"><i className="gp-cal-dot gp-cal-dot-green" /> Green</span>
            <span className="gp-cal-key"><i className="gp-cal-dot gp-cal-dot-mv" /> MV</span>
            <span className="gp-cal-key"><i className="gp-cal-dot gp-cal-dot-externo" /> Externo</span>
          </>
        )}
        <span className="gp-cal-key"><i className="gp-cal-key-feriado" /> Feriado</span>
        {!expandido && value && value.slice(0, 7) !== mesAtual && (
          <button type="button" className="gp-cal-back" onClick={() => onMesChange(inicioDoMes(value))}>
            Voltar à data
          </button>
        )}
        {!expandido && (!value || value.slice(0, 7) === mesAtual) && hoje.slice(0, 7) !== mesAtual && (
          <button type="button" className="gp-cal-back" onClick={() => onMesChange(inicioDoMes(hoje))}>
            Hoje
          </button>
        )}
      </div>
    </div>
  );
}
