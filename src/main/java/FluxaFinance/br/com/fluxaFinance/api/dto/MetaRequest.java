package FluxaFinance.br.com.fluxaFinance.api.dto;

import java.time.LocalDate;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

public record MetaRequest(
        @NotNull(message = "O valor da meta é obrigatório.")
        @DecimalMin(value = "0.01", message = "A meta deve ser maior que zero.")
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.")
        BigDecimal valorMeta,
        LocalDate prazoMeta) { }
