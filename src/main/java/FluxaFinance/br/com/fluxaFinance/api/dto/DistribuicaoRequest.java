package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;

public record DistribuicaoRequest(
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.")
        @NotNull(message = "O valor disponível é obrigatório.") @DecimalMin(value = "0.01", message = "O valor disponível deve ser maior que zero.") BigDecimal valorDisponivel,
        @NotEmpty(message = "Adicione ao menos um item à distribuição.") List<@Valid ItemDistribuicaoRequest> itens) { }
