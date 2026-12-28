import { obterToken } from "../auth/sessao";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3000";

export class ApiError extends Error {
  constructor(codigo, mensagem, reservas = [], detalhes = {}) {
    super(mensagem || codigo);
    this.name = "ApiError";
    this.codigo = codigo;
    this.reservas = reservas;
    // Corpo completo da resposta (ex.: datas ocupadas de uma série)
    this.detalhes = detalhes;
  }
}

async function request(path, options = {}) {
  let response;
  let token;

  try {
    token = await obterToken();
  } catch {
    throw new ApiError("NAO_AUTENTICADO", "Sua sessão expirou. Faça login novamente.");
  }

  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers,
      ...options,
    });
  } catch {
    throw new ApiError(
      "ERRO_REDE",
      "Não foi possível conectar ao servidor. Verifique se a API está em execução."
    );
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    if (data && data.erro) {
      throw new ApiError(
        data.erro,
        data.mensagem || data.erro,
        data.reservas || [],
        data
      );
    }

    throw new ApiError(
      "ERRO_SERVIDOR",
      "Ocorreu um erro inesperado no servidor. Tente novamente."
    );
  }

  return data;
}

function buildQuery(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (
      value !== undefined &&
      value !== null &&
      value !== ""
    ) {
      params.set(key, value);
    }
  });

  const qs = params.toString();

  return qs ? `?${qs}` : "";
}

export const reservasApi = {
  listar(filters = {}) {
    return request(`/reservas${buildQuery(filters)}`);
  },

  buscar(id) {
    return request(`/reservas/${id}`);
  },

  criar(payload) {
    return request("/reservas", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  editar(id, payload) {
    return request(`/reservas/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  // escopo: "esta" | "seguintes" | "todas" (as duas últimas só em séries)
  cancelar(id, escopo = "esta") {
    return request(`/reservas/${id}/cancelar`, {
      method: "PATCH",
      body: JSON.stringify({ escopo }),
    });
  },

  // Reserva recorrente: payload da reserva + recorrencia { tipo, ate, excluir }
  criarSerie(payload) {
    return request("/reservas/serie", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  previaSerie(payload) {
    return request("/reservas/serie/previa", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  pausar(id) {
    return request(`/reservas/${id}/standby`, {
      method: "PATCH",
    });
  },

  retomar(id) {
    return request(`/reservas/${id}/retomar`, {
      method: "PATCH",
    });
  },

  encerrar(id) {
    return request(`/reservas/${id}/encerrar`, {
      method: "PATCH",
    });
  },

  estender(id, horaFim) {
    return request(`/reservas/${id}/estender`, {
      method: "PATCH",
      body: JSON.stringify({ hora_fim: horaFim }),
    });
  },

  aplicarPrioridade(payload) {
    return request("/reservas/prioridade", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};