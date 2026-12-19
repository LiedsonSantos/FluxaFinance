package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.Positive;

public record ExcluirCategoriaRequest(@Positive(message = "O ID da categoria de destino deve ser positivo.") Integer categoriaDestinoId) { }
