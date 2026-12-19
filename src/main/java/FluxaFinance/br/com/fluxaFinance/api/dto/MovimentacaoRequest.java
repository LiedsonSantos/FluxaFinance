package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record MovimentacaoRequest(
        @NotNull(message = "O valor é obrigatório.")
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.")
        @DecimalMin(value = "0.01", message = "O valor deve ser maior que zero.") BigDecimal valor,
        @Size(max = 250, message = "A descrição deve ter no máximo 250 caracteres.") String descricao) { }
