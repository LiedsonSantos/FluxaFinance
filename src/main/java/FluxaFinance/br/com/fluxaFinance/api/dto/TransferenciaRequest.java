package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record TransferenciaRequest(
        @NotNull @Positive Integer cofreOrigemId,
        @NotNull @Positive Integer cofreDestinoId,
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.")
        @NotNull @DecimalMin("0.01") BigDecimal valor,
        @Size(max = 250) String descricao) { }
