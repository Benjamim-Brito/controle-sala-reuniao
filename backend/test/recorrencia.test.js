const { test } = require("node:test");
const assert = require("node:assert/strict");

const { gerarDatas } = require("../src/utils/recorrencia");

test("mensal usa o último dia quando o mês é mais curto", () => {
    assert.deepEqual(gerarDatas("2027-01-30", "MENSAL", "2027-04-30"), [
        "2027-01-30",
        "2027-02-28",
        "2027-03-30",
        "2027-04-30"
    ]);

    assert.deepEqual(gerarDatas("2028-01-31", "MENSAL", "2028-03-31"), [
        "2028-01-31",
        "2028-02-29",
        "2028-03-31"
    ]);
});

test("diária pula sábado e domingo", () => {
    assert.deepEqual(gerarDatas("2027-01-07", "DIARIA", "2027-01-12"), [
        "2027-01-07",
        "2027-01-08",
        "2027-01-11",
        "2027-01-12"
    ]);
});

test("semanal repete no mesmo dia da semana", () => {
    assert.deepEqual(gerarDatas("2027-01-04", "SEMANAL", "2027-01-25"), [
        "2027-01-04",
        "2027-01-11",
        "2027-01-18",
        "2027-01-25"
    ]);
});
