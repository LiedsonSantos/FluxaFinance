package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

public record PropostaRequest(
        @NotNull(message = "O valor disponível é obrigatório.")
        @DecimalMin(value = "0.01", message = "O valor disponível deve ser maior que zero.")
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal valorDisponivel) { }
