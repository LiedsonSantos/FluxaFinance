package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.math.BigDecimal;

public record ItemDistribuicaoRequest(
        @NotNull(message = "A categoria é obrigatória.") @Positive(message = "O ID da categoria deve ser positivo.") Integer categoriaId,
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.")
        @NotNull(message = "O valor atribuído é obrigatório.") @DecimalMin(value = "0.01", message = "O valor atribuído deve ser maior que zero.") BigDecimal valorAtribuido) { }
