package FluxaFinance.br.com.fluxaFinance.api.dto;

import jakarta.validation.constraints.Size;

public record ZerarRequest(@Size(max = 250, message = "A descrição deve ter no máximo 250 caracteres.") String descricao) { }
