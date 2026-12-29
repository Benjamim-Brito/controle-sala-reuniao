import { useEffect, useMemo, useState } from "react";
import { CalendarDays, AlertCircle, AlertTriangle, CircleCheck, Repeat, PartyPopper } from "lucide-react";
import Modal from "../Modal";
import CalendarPicker from "../CalendarPicker/CalendarPicker";
import { diasDaGrade, inicioDoMes } from "../../utils/calendario";
import { formatDateBR, fromISODate, monthName, toISODate, timeToMinutes, weekdayLong } from "../../utils/date";
import { avaliarHorario, descreverConflito } from "../../utils/disponibilidade";
import {
  TIPOS_REPETICAO,
  atalhosAte,
  ateSugerido,
  dataLimite,
  descreverSerie,
  gerarDatas,
} from "../../utils/recorrencia";
import { feriadoDe, nomeFeriado } from "../../utils/feriados";
import { reservasApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import "./ReservationModal.css";

const SEM_REPETICAO = { tipo: null, ate: "", excluir: [] };

const ESCOPOS_EDICAO = [
  { valor: "esta", label: "Só esta data" },
  { valor: "seguintes", label: "Esta e as próximas" },
];

function dataPorExtenso(iso) {
  if (!iso) return "";
  return `${weekdayLong(iso)}, ${fromISODate(iso).getDate()} de ${monthName(iso).toLowerCase()}`;
}

function datasCurtas(lista) {
  return lista.map((d) => formatDateBR(d).slice(0, 5)).join(", ");
}

const EMPTY_FORM = {
  data: toISODate(new Date()),
  hora_inicio: "",
  hora_fim: "",
  responsavel: "",
  setor: "",
  empresa: "GREEN",
  motivo: "",
};

// Atalhos de duração: preenchem o horário final, que continua editável
const DURACOES = [
  { minutos: 20, label: "20 min" },
  { minutos: 30, label: "30 min" },
  { minutos: 45, label: "45 min" },
  { minutos: 60, label: "1h" },
  { minutos: 90, label: "1h30" },
];

function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function toFormState(reserva) {
  const base = EMPTY_FORM;
  if (!reserva) return base;
  return {
    data: reserva.data || base.data,
    hora_inicio: (reserva.hora_inicio || "").slice(0, 5),
    hora_fim: (reserva.hora_fim || "").slice(0, 5),
    responsavel: reserva.responsavel || "",
    setor: reserva.setor || "",
    empresa: reserva.empresa || "GREEN",
    motivo: reserva.motivo || "",
  };
}

export default function ReservationModal({ open, mode = "create", reserva, onClose, onSubmit, submitting }) {
  const { usuario } = useAuth();
  const [form, setForm] = useState(() => toFormState(reserva));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [mes, setMes] = useState(() => inicioDoMes(toFormState(reserva).data));
  const [repeticao, setRepeticao] = useState(SEM_REPETICAO);
  const [escopo, setEscopo] = useState("esta");
  const [previa, setPrevia] = useState(null);
  const [reservasDoMes, setReservasDoMes] = useState([]);
  const [expandido, setExpandido] = useState(false);

  const daSerie = mode === "edit" && !!reserva?.serie_id;
  const repetindo = mode === "create" && !!repeticao.tipo;

  useEffect(() => {
    if (open) {
      const inicial = toFormState(reserva);
      setForm(inicial);
      setErrors({});
      setFormError("");
      setMes(inicioDoMes(inicial.data));
      setRepeticao(SEM_REPETICAO);
      setEscopo("esta");
      setPrevia(null);
      setExpandido(false);
    }
  }, [open, reserva, mode]);

  // Reservas do mês visível, para os pontinhos do calendário
  useEffect(() => {
    if (!open) return;
    const grade = diasDaGrade(mes);
    const periodo = expandido
      ? { data_inicio: `${mes.slice(0, 4)}-01-01`, data_fim: `${mes.slice(0, 4)}-12-31` }
      : { data_inicio: grade[0], data_fim: grade[grade.length - 1] };
    let ativo = true;
    reservasApi
      .listar(periodo)
      .then((lista) => ativo && setReservasDoMes(Array.isArray(lista) ? lista : []))
      .catch(() => ativo && setReservasDoMes([]));
    return () => {
      ativo = false;
    };
  }, [open, mes, expandido]);

  const reservasPorDia = useMemo(() => {
    const mapa = {};
    for (const r of reservasDoMes) {
      if (mode === "edit" && r.id === reserva?.id) continue;
      (mapa[r.data] ||= []).push(r);
    }
    return mapa;
  }, [reservasDoMes, mode, reserva]);

  const datasDaSerie = useMemo(
    () => (repetindo ? gerarDatas(form.data, repeticao.tipo, repeticao.ate) : []),
    [repetindo, form.data, repeticao.tipo, repeticao.ate]
  );

  const horarioCompleto =
    form.hora_inicio && form.hora_fim && form.hora_fim > form.hora_inicio;

  // Prévia do backend: quais datas da repetição estão livres
  useEffect(() => {
    setPrevia(null);
    if (!open || !repetindo || !horarioCompleto || datasDaSerie.length === 0) return;
    let ativo = true;
    const timer = setTimeout(() => {
      reservasApi
        .previaSerie({
          data: form.data,
          hora_inicio: form.hora_inicio,
          hora_fim: form.hora_fim,
          responsavel: form.responsavel.trim() || "-",
          setor: form.setor.trim() || "-",
          empresa: form.empresa,
          recorrencia: { tipo: repeticao.tipo, ate: repeticao.ate, excluir: repeticao.excluir },
        })
        .then((r) => ativo && setPrevia(r.datas || []))
        .catch(() => ativo && setPrevia(null));
    }, 350);
    return () => {
      ativo = false;
      clearTimeout(timer);
    };
    // responsavel/setor não mudam o resultado: ficam fora para não repetir a consulta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, repetindo, horarioCompleto, form.data, form.hora_inicio, form.hora_fim, form.empresa, repeticao, datasDaSerie.length]);

  const situacaoPorData = useMemo(() => {
    const mapa = {};
    for (const d of previa || []) mapa[d.data] = d;
    return mapa;
  }, [previa]);

  const marcas = useMemo(() => {
    const mapa = {};
    for (const d of datasDaSerie) {
      if (repeticao.excluir.includes(d)) mapa[d] = "excluida";
      else if (situacaoPorData[d]?.situacao === "ocupada") mapa[d] = "ocupada";
      else if (situacaoPorData[d]?.situacao === "passada") mapa[d] = "passada";
      else mapa[d] = "serie";
    }
    return mapa;
  }, [datasDaSerie, repeticao.excluir, situacaoPorData]);

  const resumoSerie = useMemo(() => {
    const valores = Object.entries(marcas);
    const ocupadas = valores.filter(([, m]) => m === "ocupada" || m === "passada").map(([d]) => d);
    const tiradas = valores.filter(([, m]) => m === "excluida").map(([d]) => d);
    const criadas = valores.length - ocupadas.length - tiradas.length;
    // Feriados entre as datas que serão criadas (só aviso)
    const feriados = valores
      .filter(([d, m]) => m === "serie" && feriadoDe(d))
      .map(([d]) => d);
    return { criadas, ocupadas, tiradas, feriados };
  }, [marcas]);

  function escolherData(iso) {
    setField("data", iso);
    setMes(inicioDoMes(iso));
    if (repeticao.tipo) {
      setRepeticao((prev) => {
        const ateValido = prev.ate >= iso && prev.ate <= dataLimite(iso);
        return { ...prev, excluir: [], ate: ateValido ? prev.ate : ateSugerido(prev.tipo, iso) };
      });
    }
  }

  function escolherTipo(tipo) {
    setRepeticao(tipo ? { tipo, ate: ateSugerido(tipo, form.data), excluir: [] } : SEM_REPETICAO);
    setErrors((prev) => ({ ...prev, ate: undefined }));
  }

  function alternarData(iso) {
    setRepeticao((prev) => ({
      ...prev,
      excluir: prev.excluir.includes(iso) ? prev.excluir.filter((d) => d !== iso) : [...prev.excluir, iso],
    }));
  }

  function escolherEscopo(valor) {
    setEscopo(valor);
    // Na série inteira o dia não muda: volta para a data original
    if (valor === "seguintes") {
      setField("data", original.data);
      setMes(inicioDoMes(original.data));
    }
  }

  const [reservasDoDia, setReservasDoDia] = useState([]);
  const [agora, setAgora] = useState(() => new Date());

  useEffect(() => {
    if (!open || !/^\d{4}-\d{2}-\d{2}$/.test(form.data)) {
      setReservasDoDia([]);
      return;
    }
    let ativo = true;
    reservasApi
      .listar({ data: form.data })
      .then((lista) => ativo && setReservasDoDia(Array.isArray(lista) ? lista : []))
      .catch(() => ativo && setReservasDoDia([]));
    return () => {
      ativo = false;
    };
  }, [open, form.data]);

  // Atualiza o "agora" enquanto o formulário está aberto (aviso de horário passado)
  useEffect(() => {
    if (!open) return;
    setAgora(new Date());
    const id = setInterval(() => setAgora(new Date()), 30000);
    return () => clearInterval(id);
  }, [open]);

  const original = useMemo(() => toFormState(reserva), [reserva]);

  const situacao = useMemo(
    () =>
      avaliarHorario(form, reservasDoDia, {
        ignorarId: mode === "edit" ? reserva?.id : null,
        // Na edição de uma reunião em andamento, só avisa se a data/início mudarem
        checarPassado:
          mode !== "edit" ||
          form.data !== original.data ||
          form.hora_inicio !== original.hora_inicio,
        agora,
      }),
    [form, reservasDoDia, mode, reserva, original, agora]
  );

  function setField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  const duracaoAtual =
    form.hora_inicio && form.hora_fim
      ? timeToMinutes(form.hora_fim) - timeToMinutes(form.hora_inicio)
      : null;

  function aplicarDuracao(minutos) {
    const fim = timeToMinutes(form.hora_inicio) + minutos;
    if (fim >= 24 * 60) return;
    setField("hora_fim", minutesToTime(fim));
  }

  function validate() {
    const next = {};
    if (!form.data) next.data = "Informe a data.";
    if (!form.hora_inicio) next.hora_inicio = "Informe o horário inicial.";
    if (!form.hora_fim) next.hora_fim = "Informe o horário final.";
    if (form.hora_inicio && form.hora_fim && form.hora_fim <= form.hora_inicio) {
      next.hora_fim = "O horário final deve ser maior que o inicial.";
    }
    if (!form.responsavel.trim()) next.responsavel = "Informe para quem é a reunião.";
    if (!form.setor.trim()) next.setor = "Informe o setor.";
    if (!form.empresa) next.empresa = "Selecione a empresa.";
    if (repetindo) {
      if (!repeticao.ate) next.ate = "Informe até quando repetir.";
      else if (repeticao.ate < form.data) next.ate = "Precisa ser depois da primeira data.";
      else if (repeticao.ate > dataLimite(form.data)) next.ate = "A repetição pode durar no máximo 1 ano.";
      else if (resumoSerie.criadas === 0) next.ate = "Nenhuma data livre sobrou na repetição.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (submitting) return;
    if (!validate()) return;

    const payload = {
      data: form.data,
      hora_inicio: form.hora_inicio,
      hora_fim: form.hora_fim,
      responsavel: form.responsavel.trim(),
      setor: form.setor.trim(),
      empresa: form.empresa,
      motivo: form.motivo.trim() || undefined,
    };

    if (repetindo) {
      payload.recorrencia = {
        tipo: repeticao.tipo,
        ate: repeticao.ate,
        excluir: repeticao.excluir,
      };
    }

    if (daSerie) payload.escopo = escopo;

    const result = await onSubmit(payload);
    if (result && !result.ok && !result.handled) {
      setFormError(result.mensagem || "Não foi possível salvar a reserva.");
    }
  }

  const textoBotao = submitting
    ? "Salvando…"
    : mode === "edit"
      ? daSerie && escopo === "seguintes"
        ? "Salvar nesta e nas próximas"
        : "Salvar alterações"
      : repetindo
        ? `Reservar ${resumoSerie.criadas} ${resumoSerie.criadas === 1 ? "data" : "datas"}`
        : "Reservar sala";

  return (
    <Modal open={open} onClose={onClose} width={900} title="Reserva de sala">
      <form className="gp-resform" onSubmit={handleSubmit} noValidate>
        <div className="gp-resform-header">
          <div className="gp-resform-icon">
            <CalendarDays size={20} />
          </div>
          <div>
            <h3 className="gp-resform-title">
              {mode === "edit" ? "Editar reserva" : "Nova reserva"}
            </h3>
            <p className="gp-resform-subtitle">Sala de reunião · Green Paperless</p>
          </div>
        </div>

        {formError && (
          <div className="gp-resform-alert">
            <AlertCircle size={16} />
            <span>{formError}</span>
          </div>
        )}

        <div className={`gp-resform-layout ${expandido ? "is-expanded" : ""}`}>
          <div className="gp-resform-agenda">
            <CalendarPicker
              value={form.data}
              mes={mes}
              onMesChange={setMes}
              onSelect={escolherData}
              onToggle={repetindo ? alternarData : undefined}
              min={mode === "create" ? toISODate(new Date()) : undefined}
              marcas={marcas}
              reservasPorDia={reservasPorDia}
              bloqueado={daSerie && escopo === "seguintes"}
              expandido={expandido}
              onExpandir={setExpandido}
            />
            {errors.data && <em className="gp-resform-erro">{errors.data}</em>}

            {repetindo && (
              <div className="gp-repeat-resumo-wrap">
                    <div className="gp-repeat-resumo">
                      <strong>
                        {resumoSerie.criadas} {resumoSerie.criadas === 1 ? "reserva será criada" : "reservas serão criadas"}
                      </strong>
                      {resumoSerie.ocupadas.length > 0 && (
                        <p className="gp-repeat-ocupadas">
                          <AlertTriangle size={13} />
                          {resumoSerie.ocupadas.length === 1 ? "1 data ocupada fica" : `${resumoSerie.ocupadas.length} datas ocupadas ficam`}{" "}
                          de fora: {datasCurtas(resumoSerie.ocupadas)}
                        </p>
                      )}
                      {resumoSerie.feriados.length > 0 && (
                        <p className="gp-repeat-feriados">
                          <PartyPopper size={13} />
                          {resumoSerie.feriados.length === 1 ? "1 data cai em feriado" : `${resumoSerie.feriados.length} datas caem em feriado`}:{" "}
                          {resumoSerie.feriados
                            .map((d) => `${formatDateBR(d).slice(0, 5)} (${feriadoDe(d).nome})`)
                            .join(", ")}
                          . Se a sala não for usada, clique na data para tirar.
                        </p>
                      )}
                      {resumoSerie.tiradas.length > 0 && (
                        <p>Você tirou: {datasCurtas(resumoSerie.tiradas)}</p>
                      )}
                      {!horarioCompleto && <p>Escolha o horário para ver quais datas estão livres.</p>}
                      <p className="gp-repeat-dica">Clique numa data verde do calendário para tirar (ex.: feriado).</p>
                    </div>
              </div>
            )}
          </div>

          <div className="gp-resform-grid">
            <div className="gp-field gp-field-full gp-resform-dia">
              <span>{repetindo ? "Primeira data" : "Data"}</span>
              <strong>{dataPorExtenso(form.data)}</strong>
              {feriadoDe(form.data) && (
                <span className="gp-resform-feriado">
                  <PartyPopper size={13} /> Feriado: {nomeFeriado(feriadoDe(form.data))}. A reserva pode ser feita normalmente.
                </span>
              )}
            </div>

              {daSerie && (
                <div className="gp-repeat gp-field-full">
                  <div className="gp-repeat-label">
                    <Repeat size={14} /> {descreverSerie(reserva.serie_tipo, reserva.data)}
                  </div>
                  <div className="gp-segment" style={{ "--gp-segment-n": 2 }} role="radiogroup" aria-label="Aplicar alteração em">
                    {ESCOPOS_EDICAO.map(({ valor, label }) => (
                      <button
                        key={valor}
                        type="button"
                        role="radio"
                        aria-checked={escopo === valor}
                        className={`gp-segment-item ${escopo === valor ? "is-active" : ""}`}
                        onClick={() => escolherEscopo(valor)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="gp-repeat-desc">
                    {escopo === "seguintes"
                      ? "Horário e dados mudam nesta data e nas próximas da série. O dia de cada uma continua o mesmo."
                      : "Só esta data muda. As outras datas da série continuam como estão."}
                  </p>
                </div>
              )}


            <label className="gp-field">
              <span>Horário inicial</span>
              <input
                type="time"
                value={form.hora_inicio}
                onChange={(e) => setField("hora_inicio", e.target.value)}
              />
              {errors.hora_inicio && <em>{errors.hora_inicio}</em>}
            </label>

            <label className="gp-field">
              <span>Horário final</span>
              <input
                type="time"
                value={form.hora_fim}
                min={form.hora_inicio || undefined}
                onChange={(e) => setField("hora_fim", e.target.value)}
              />
              {errors.hora_fim && <em>{errors.hora_fim}</em>}
            </label>

            <div className="gp-field gp-field-full">
              <span>Duração</span>
              <div className="gp-resform-duracoes">
                {DURACOES.map(({ minutos, label }) => (
                  <button
                    key={minutos}
                    type="button"
                    className={`gp-btn gp-btn-ghost gp-btn-sm gp-resform-duracao ${
                      duracaoAtual === minutos ? "is-active" : ""
                    }`}
                    disabled={!form.hora_inicio}
                    onClick={() => aplicarDuracao(minutos)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!form.hora_inicio && (
                <em className="gp-field-optional">Escolha o horário inicial para usar os atalhos.</em>
              )}
            </div>

              {mode === "create" && (
                <div className="gp-repeat gp-field-full">
                  <div className="gp-repeat-label">
                    <Repeat size={14} /> Repetir
                  </div>
                  <div className="gp-segment" role="radiogroup" aria-label="Repetição">
                    {TIPOS_REPETICAO.map(({ tipo, label }) => (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={repeticao.tipo === tipo}
                        className={`gp-segment-item ${repeticao.tipo === tipo ? "is-active" : ""}`}
                        onClick={() => escolherTipo(tipo)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {repetindo && (
                    <div className="gp-repeat-body">
                      <p className="gp-repeat-desc">
                        {descreverSerie(repeticao.tipo, form.data)}
                        {repeticao.tipo === "MENSAL" && Number(form.data.slice(8)) > 28 &&
                          `. Nos meses sem o dia ${Number(form.data.slice(8))}, usa o último dia do mês.`}
                        {repeticao.tipo === "DIARIA" && ". Sábados e domingos ficam de fora."}
                      </p>

                      <div className="gp-repeat-ate">
                        <label className="gp-field">
                          <span>Até</span>
                          <input
                            type="date"
                            value={repeticao.ate}
                            min={form.data}
                            max={dataLimite(form.data)}
                            onChange={(e) => {
                              setRepeticao((prev) => ({ ...prev, ate: e.target.value, excluir: [] }));
                              setErrors((prev) => ({ ...prev, ate: undefined }));
                            }}
                          />
                        </label>
                        <div className="gp-repeat-atalhos">
                          {atalhosAte(repeticao.tipo, form.data).map(({ label, ate }) => (
                            <button
                              key={label}
                              type="button"
                              className={`gp-chip ${repeticao.ate === ate ? "is-active" : ""}`}
                              onClick={() => setRepeticao((prev) => ({ ...prev, ate, excluir: [] }))}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {errors.ate && <em className="gp-resform-erro">{errors.ate}</em>}

                    </div>
                  )}
                </div>
              )}


            {situacao && !repetindo && (
              <div
                className={`gp-field-full gp-resform-check gp-resform-check-${situacao.tipo}`}
                role={situacao.tipo === "ok" ? "status" : "alert"}
              >
                {situacao.tipo === "ok" ? (
                  <CircleCheck size={16} />
                ) : situacao.tipo === "aviso" ? (
                  <AlertTriangle size={16} />
                ) : (
                  <AlertCircle size={16} />
                )}
                <div>
                  <strong>{situacao.titulo}</strong>
                  {situacao.detalhe && <p>{situacao.detalhe}</p>}
                  {situacao.conflitos.length > 0 && (
                    <ul>
                      {situacao.conflitos.map((r) => (
                        <li key={r.id}>{descreverConflito(r)}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            <label className="gp-field">
              <span>Empresa</span>
              <select value={form.empresa} onChange={(e) => setField("empresa", e.target.value)}>
                <option value="GREEN">Green</option>
                <option value="MV">MV</option>
                <option value="EXTERNO">Externo / Outros</option>
              </select>
              {errors.empresa && <em>{errors.empresa}</em>}
            </label>

            <label className="gp-field">
              <span>Marcado por</span>
              {/* O backend grava sempre o usuário logado */}
              <input type="text" value={usuario?.nome || ""} readOnly aria-readonly="true" title="Preenchido com o usuário logado" />
            </label>

            <label className="gp-field">
              <span>Para quem (responsável)</span>
              <input
                type="text"
                placeholder="Nome de quem vai usar a sala"
                value={form.responsavel}
                onChange={(e) => setField("responsavel", e.target.value)}
              />
              {errors.responsavel && <em>{errors.responsavel}</em>}
            </label>

            <label className="gp-field">
              <span>Setor</span>
              <input
                type="text"
                placeholder="Ex.: Projetos, TI, Financeiro"
                value={form.setor}
                onChange={(e) => setField("setor", e.target.value)}
              />
              {errors.setor && <em>{errors.setor}</em>}
            </label>

            <label className="gp-field gp-field-full">
              <span>Motivo / Assunto <em className="gp-field-optional">(opcional)</em></span>
              <textarea
                rows={2}
                placeholder="Sobre o que é a reunião?"
                value={form.motivo}
                onChange={(e) => setField("motivo", e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="gp-resform-actions">
          <button type="button" className="gp-btn gp-btn-secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </button>
          <button type="submit" className="gp-btn gp-btn-primary" disabled={submitting}>
            {textoBotao}
          </button>
        </div>
      </form>
    </Modal>
  );
}
