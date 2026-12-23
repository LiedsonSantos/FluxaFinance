package FluxaFinance.br.com.fluxaFinance.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/** A última taxa do CDI guardada, em % ao dia útil. Os dois campos vêm nulos enquanto nenhuma foi baixada. */
public record TaxaCdiResponse(LocalDate data, BigDecimal valor) { }
