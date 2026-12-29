import { useEffect, useState } from "react";
import { AlertTriangle, Repeat } from "lucide-react";
import Modal from "../Modal";
import { descreverSerie } from "../../utils/recorrencia";
import { formatDateBR } from "../../utils/date";
import "./CancelReservationModal.css";

const ESCOPOS = [
  { valor: "esta", label: "Só esta data", detalhe: (r) => `Cancela só ${formatDateBR(r.data)}.` },
  { valor: "seguintes", label: "Esta e as próximas", detalhe: (r) => `Cancela ${formatDateBR(r.data)} e todas as datas depois dela.` },
  { valor: "todas", label: "A série inteira", detalhe: () => "Cancela todas as datas que ainda não aconteceram." },
];

/**
 * Confirmação de cancelamento. Numa reserva de série, pergunta se
 * cancela só esta data, esta e as próximas, ou a série inteira.
 */
export default function CancelReservationModal({ reserva, loading = false, onConfirm, onClose }) {
  const [escopo, setEscopo] = useState("esta");
  const daSerie = !!reserva?.serie_id;

  useEffect(() => {
    setEscopo("esta");
  }, [reserva]);

  return (
    <Modal open={!!reserva} onClose={onClose} width={daSerie ? 460 : 420}>
      <div className="gp-confirm">
        <div className="gp-confirm-icon gp-confirm-icon-danger">
          <AlertTriangle size={22} />
        </div>
        <h3 className="gp-confirm-title">Cancelar reserva?</h3>
        <p className="gp-confirm-desc">
          {daSerie
            ? "Esta reserva faz parte de uma repetição. As datas canceladas continuam no histórico."
            : "A reserva sairá da agenda ativa, mas permanecerá disponível no histórico."}
        </p>

        {daSerie && (
          <div className="gp-cancel-escopo" role="radiogroup" aria-label="O que cancelar">
            <span className="gp-cancel-serie">
              <Repeat size={13} /> {descreverSerie(reserva.serie_tipo, reserva.data)}
            </span>
            {ESCOPOS.map(({ valor, label, detalhe }) => (
              <label key={valor} className={`gp-cancel-opcao ${escopo === valor ? "is-active" : ""}`}>
                <input
                  type="radio"
                  name="escopo-cancelamento"
                  value={valor}
                  checked={escopo === valor}
                  onChange={() => setEscopo(valor)}
                />
                <span>
                  <strong>{label}</strong>
                  <small>{detalhe(reserva)}</small>
                </span>
              </label>
            ))}
          </div>
        )}

        <div className="gp-confirm-actions">
          <button className="gp-btn gp-btn-secondary" onClick={onClose} disabled={loading}>
            Voltar
          </button>
          <button className="gp-btn gp-btn-danger" onClick={() => onConfirm(escopo)} disabled={loading}>
            {loading ? "Aguarde…" : escopo === "esta" ? "Cancelar reserva" : "Cancelar datas"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
