import {
  useCallback,
  useState
} from "react";

import {
  reservasApi,
  ApiError
} from "../services/api";

import { useToast } from "../context/ToastContext";

import { formatDateBR } from "../utils/date";

function listarDatas(datas) {
  const curtas = datas.map((d) => formatDateBR(d).slice(0, 5));
  return curtas.length > 8
    ? `${curtas.slice(0, 8).join(", ")} e mais ${curtas.length - 8}`
    : curtas.join(", ");
}

export function useReservationFlow({
  onChanged
} = {}) {
  const toast = useToast();

  const [
    formState,
    setFormState
  ] = useState({
    open: false,
    mode: "create",
    reserva: null
  });

  const [
    conflict,
    setConflict
  ] = useState(null);

  const [
    cancelTarget,
    setCancelTarget
  ] = useState(null);

  const [
    submitting,
    setSubmitting
  ] = useState(false);

  const [
    cancelling,
    setCancelling
  ] = useState(false);

  const [
    changingStatus,
    setChangingStatus
  ] = useState(false);

  const openCreate = useCallback(
    (prefill = null) => {
      setFormState({
        open: true,
        mode: "create",
        reserva: prefill
      });
    },
    []
  );

  const openEdit = useCallback(
    (reserva) => {
      setFormState({
        open: true,
        mode: "edit",
        reserva
      });
    },
    []
  );

  const closeForm = useCallback(() => {
    if (submitting) return;

    setFormState((prev) => ({
      ...prev,
      open: false
    }));
  }, [submitting]);

  const closeConflict =
    useCallback(
      () => setConflict(null),
      []
    );

  const openCancelConfirm =
    useCallback(
      (reserva) =>
        setCancelTarget(reserva),
      []
    );

  const closeCancelConfirm =
    useCallback(() => {
      if (cancelling) return;

      setCancelTarget(null);
    }, [cancelling]);

  const submitForm = useCallback(
    async (payload) => {
      setSubmitting(true);

      try {
        if (
          formState.mode === "edit" &&
          formState.reserva
        ) {
          const resposta = await reservasApi.editar(
            formState.reserva.id,
            payload
          );

          toast.success(
            resposta?.atualizadas > 1
              ? `${resposta.atualizadas} reservas da série foram atualizadas.`
              : "Reserva atualizada com sucesso."
          );
        } else if (payload.recorrencia) {
          const resposta = await reservasApi.criarSerie(payload);

          const criadas = resposta.criadas?.length || 0;
          const puladas = resposta.puladas || [];

          if (puladas.length > 0) {
            toast.warning(
              `${criadas} reservas criadas. Ficaram de fora (horário ocupado ou já passado): ${listarDatas(puladas.map((p) => p.data))}.`,
              { duration: 12000 }
            );
          } else {
            toast.success(`${criadas} reservas criadas na repetição.`);
          }
        } else {
          await reservasApi.criar(payload);

          let aviso =
            "Reserva criada com sucesso. Em caso de necessidade emergencial, a reunião poderá ser interrompida e colocada em stand by.";

          if (
            payload.empresa === "MV" ||
            payload.empresa === "EXTERNO"
          ) {
            aviso +=
              " Reservas da GREEN possuem prioridade sobre reservas externas.";
          }

          toast.warning(
            aviso,
            {
              duration: 10000
            }
          );
        }

        setFormState({
          open: false,
          mode: "create",
          reserva: null
        });

        onChanged?.();

        return {
          ok: true
        };
      } catch (err) {
        if (
          err instanceof ApiError &&
          (
            err.codigo === "CONFLITO" ||
            err.codigo ===
              "PRIORIDADE_DISPONIVEL"
          )
        ) {
          setFormState(
            (prev) => ({
              ...prev,
              open: false
            })
          );

          setConflict({
            tipo: err.codigo,
            mensagem: err.message,
            reservas: err.reservas,
            payload,
            // Na edição, a prioridade deve atualizar a reserva original
            reservaId:
              formState.mode === "edit"
                ? formState.reserva?.id ?? null
                : null
          });

          return {
            ok: false,
            handled: true
          };
        }

        let mensagem =
          err instanceof ApiError
            ? err.message
            : "Não foi possível salvar a reserva. Tente novamente.";

        // Série: diz quais datas atrapalharam
        const datasOcupadas =
          err instanceof ApiError
            ? (err.detalhes?.ocupadas || err.detalhes?.puladas || []).map((d) => d.data)
            : [];

        if (datasOcupadas.length > 0) {
          mensagem += ` Datas: ${listarDatas(datasOcupadas)}.`;
        }

        toast.error(mensagem);

        return {
          ok: false,
          mensagem
        };
      } finally {
        setSubmitting(false);
      }
    },
    [
      formState,
      onChanged,
      toast
    ]
  );

  const usePriority =
    useCallback(async () => {
      if (!conflict?.payload) return;

      setSubmitting(true);

      try {
        const {
          empresa: _empresa,
          ...prioridadePayload
        } = conflict.payload;

        await reservasApi.aplicarPrioridade({
          ...prioridadePayload,
          id: conflict.reservaId ?? undefined
        });

        toast.success(
          "Prioridade aplicada. Reserva confirmada para a Green."
        );

        setConflict(null);

        onChanged?.();
      } catch (err) {
        const mensagem =
          err instanceof ApiError
            ? err.message
            : "Não foi possível aplicar a prioridade.";

        toast.error(mensagem);
      } finally {
        setSubmitting(false);
      }
    }, [
      conflict,
      onChanged,
      toast
    ]);

  // escopo: "esta" | "seguintes" | "todas" (séries)
  const confirmCancel =
    useCallback(async (escopo = "esta") => {
      if (!cancelTarget) return;

      setCancelling(true);

      try {
        const resposta = await reservasApi.cancelar(
          cancelTarget.id,
          typeof escopo === "string" ? escopo : "esta"
        );

        toast.success(
          resposta?.canceladas > 1
            ? `${resposta.canceladas} reservas da série foram canceladas. Elas continuam no histórico.`
            : "Reserva cancelada. Ela continua disponível no histórico."
        );

        setCancelTarget(null);

        onChanged?.();
      } catch (err) {
        const mensagem =
          err instanceof ApiError
            ? err.message
            : "Não foi possível cancelar a reserva.";

        toast.error(mensagem);
      } finally {
        setCancelling(false);
      }
    }, [
      cancelTarget,
      onChanged,
      toast
    ]);

  const pauseReservation =
    useCallback(
      async (reserva) => {
        if (!reserva) return false;

        setChangingStatus(true);

        try {
          await reservasApi.pausar(
            reserva.id
          );

          toast.warning(
            "Reunião colocada em stand by. A sala está temporariamente disponível.",
            {
              duration: 7000
            }
          );

          onChanged?.();

          return true;
        } catch (err) {
          const mensagem =
            err instanceof ApiError
              ? err.message
              : "Não foi possível colocar a reunião em stand by.";

          toast.error(mensagem);

          return false;
        } finally {
          setChangingStatus(false);
        }
      },
      [
        onChanged,
        toast
      ]
    );

  const resumeReservation =
    useCallback(
      async (reserva) => {
        if (!reserva) return false;

        setChangingStatus(true);

        try {
          await reservasApi.retomar(
            reserva.id
          );

          toast.success(
            "Reunião retomada com sucesso."
          );

          onChanged?.();

          return true;
        } catch (err) {
          const mensagem =
            err instanceof ApiError
              ? err.message
              : "Não foi possível retomar a reunião.";

          toast.error(mensagem);

          return false;
        } finally {
          setChangingStatus(false);
        }
      },
      [
        onChanged,
        toast
      ]
    );

  const endReservation =
    useCallback(
      async (reserva) => {
        if (!reserva) return false;

        setChangingStatus(true);

        try {
          const resposta =
            await reservasApi.encerrar(
              reserva.id
            );

          toast.success(
            `Reunião encerrada às ${resposta.hora_fim}. O restante do horário está livre.`
          );

          onChanged?.();

          return true;
        } catch (err) {
          const mensagem =
            err instanceof ApiError
              ? err.message
              : "Não foi possível encerrar a reunião.";

          toast.error(mensagem);

          return false;
        } finally {
          setChangingStatus(false);
        }
      },
      [
        onChanged,
        toast
      ]
    );

  const extendReservation =
    useCallback(
      async (reserva, horaFim) => {
        if (!reserva || !horaFim) return false;

        setChangingStatus(true);

        try {
          await reservasApi.estender(
            reserva.id,
            horaFim
          );

          toast.success(
            `Reunião estendida até ${horaFim}.`
          );

          onChanged?.();

          return true;
        } catch (err) {
          const mensagem =
            err instanceof ApiError
              ? err.message
              : "Não foi possível estender a reunião.";

          toast.error(mensagem);

          return false;
        } finally {
          setChangingStatus(false);
        }
      },
      [
        onChanged,
        toast
      ]
    );

  return {
    formState,

    openCreate,
    openEdit,
    closeForm,

    submitForm,
    submitting,

    conflict,
    closeConflict,
    usePriority,

    cancelTarget,
    openCancelConfirm,
    closeCancelConfirm,
    confirmCancel,
    cancelling,

    pauseReservation,
    resumeReservation,
    endReservation,
    extendReservation,
    changingStatus
  };
}

export default useReservationFlow;