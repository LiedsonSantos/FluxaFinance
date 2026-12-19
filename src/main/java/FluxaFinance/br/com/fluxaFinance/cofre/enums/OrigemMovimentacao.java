package FluxaFinance.br.com.fluxaFinance.cofre.enums;

/** Separa dinheiro novo e gastos reais de ajustes e transferências internas (RF-22). */
public enum OrigemMovimentacao {
    MANUAL,
    DISTRIBUICAO,
    AJUSTE_DISTRIBUICAO,
    TRANSFERENCIA
}
