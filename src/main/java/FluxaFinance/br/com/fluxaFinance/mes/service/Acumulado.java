package FluxaFinance.br.com.fluxaFinance.mes.service;

import java.math.BigDecimal;

/** Totais de todos os meses, sem contar transferências como dinheiro novo (RF-22). */
public record Acumulado(BigDecimal totalDistribuido, BigDecimal entradasManuais, BigDecimal totalRetirado,
                        BigDecimal rendimento, BigDecimal saldoCofres) { }
