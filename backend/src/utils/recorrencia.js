/*
    Datas de uma reserva recorrente (série).

    Tipos:
    - DIARIA:  todo dia útil (segunda a sexta), mesmo horário.
    - SEMANAL: toda semana, no mesmo dia da semana.
    - MENSAL:  todo mês, no mesmo dia do mês. Se o mês não tiver
               esse dia (ex.: 30 ou 31 em fevereiro), usa o último
               dia do mês (28 ou 29/02).

    A série vai da data escolhida até a data "ate" (inclusive),
    com limite de 1 ano. O mesmo cálculo existe no frontend
    (frontend/src/utils/recorrencia.js), só para mostrar as
    datas no calendário; quem decide é sempre este arquivo.
*/

const TIPOS_RECORRENCIA = ["DIARIA", "SEMANAL", "MENSAL"];

// Uma série não pode passar de 1 ano a partir da primeira data
const LIMITE_DIAS = 366;

const paraData = (iso) => {
    const [ano, mes, dia] = iso.split("-").map(Number);
    return new Date(Date.UTC(ano, mes - 1, dia));
};

const paraISO = (d) => d.toISOString().slice(0, 10);

const somarDias = (iso, dias) => {
    const d = paraData(iso);
    d.setUTCDate(d.getUTCDate() + dias);
    return paraISO(d);
};

const ultimoDiaDoMes = (ano, mesIndice) =>
    new Date(Date.UTC(ano, mesIndice + 1, 0)).getUTCDate();

const dataLimite = (inicio) => somarDias(inicio, LIMITE_DIAS);

/*
    Retorna as datas ("AAAA-MM-DD") da série, em ordem.
    A primeira é sempre a data escolhida.
*/
const gerarDatas = (inicio, tipo, ate) => {
    const datas = [];

    if (ate < inicio) {
        return datas;
    }

    if (tipo === "DIARIA") {
        for (let atual = inicio; atual <= ate; atual = somarDias(atual, 1)) {
            const diaSemana = paraData(atual).getUTCDay();

            if (atual === inicio || (diaSemana !== 0 && diaSemana !== 6)) {
                datas.push(atual);
            }
        }
    }

    if (tipo === "SEMANAL") {
        for (let atual = inicio; atual <= ate; atual = somarDias(atual, 7)) {
            datas.push(atual);
        }
    }

    if (tipo === "MENSAL") {
        const primeiro = paraData(inicio);
        const dia = primeiro.getUTCDate();

        for (let i = 0; ; i++) {
            const ano = primeiro.getUTCFullYear();
            const mes = primeiro.getUTCMonth() + i;
            const ref = new Date(Date.UTC(ano, mes, 1));
            const diaNoMes = Math.min(
                dia,
                ultimoDiaDoMes(ref.getUTCFullYear(), ref.getUTCMonth())
            );
            const atual = paraISO(
                new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth(), diaNoMes))
            );

            if (atual > ate) {
                break;
            }

            datas.push(atual);
        }
    }

    return datas;
};

module.exports = {
    TIPOS_RECORRENCIA,
    LIMITE_DIAS,
    dataLimite,
    gerarDatas
};
