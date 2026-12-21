package FluxaFinance.br.com.fluxaFinance.cofre.enums;

/** Separa dinheiro novo e gastos reais de ajustes e transferências internas (RF-22). */
public enum OrigemMovimentacao {
    MANUAL,
    DISTRIBUICAO,
    AJUSTE_DISTRIBUICAO,
    TRANSFERENCIA,
    /** O que o cofre rendeu no banco: aumenta o saldo, mas não é dinheiro destinado. */
    RENDIMENTO
}
