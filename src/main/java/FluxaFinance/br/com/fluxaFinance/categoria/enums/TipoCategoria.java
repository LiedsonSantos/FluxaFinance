package FluxaFinance.br.com.fluxaFinance.categoria.enums;

/** Finalidade do dinheiro destinado à categoria (RF-04). */
public enum TipoCategoria {
    DESPESA,
    RESERVA,
    OBJETIVO,
    /** A sobra das distribuições: uma categoria só, criada e mantida pelo programa. */
    SALDO_LIVRE
}
