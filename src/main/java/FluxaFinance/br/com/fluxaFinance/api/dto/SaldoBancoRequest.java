package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record SaldoBancoRequest(
        @NotNull(message = "O saldo é obrigatório.")
        @DecimalMin(value = "0", message = "O saldo não pode ser negativo.")
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal saldo) { }
