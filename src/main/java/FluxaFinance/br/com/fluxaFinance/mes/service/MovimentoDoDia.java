package FluxaFinance.br.com.fluxaFinance.mes.service;

import java.math.BigDecimal;
import java.time.LocalDate;

/** O que entrou nos cofres e o que foi gasto ou retirado num dia. Transferências e correções não contam (RF-22). */
public record MovimentoDoDia(LocalDate dia, BigDecimal entradas, BigDecimal saidas) { }
