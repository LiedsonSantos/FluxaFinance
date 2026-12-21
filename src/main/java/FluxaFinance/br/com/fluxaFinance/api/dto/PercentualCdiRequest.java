package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record PercentualCdiRequest(
        @NotNull(message = "O percentual é obrigatório.")
        @DecimalMin(value = "0", message = "O percentual não pode ser negativo.")
        @DecimalMax(value = "200", message = "O percentual deve ser no máximo 200.")
        @Digits(integer = 3, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal percentualCdi) { }
