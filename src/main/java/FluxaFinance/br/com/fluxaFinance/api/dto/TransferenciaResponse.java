package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.TransferenciaCofre;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record TransferenciaResponse(Integer id, Integer cofreOrigemId, Integer cofreDestinoId,
                                    BigDecimal valor, String descricao, LocalDateTime dataHora) {
    public static TransferenciaResponse from(TransferenciaCofre t) {
        return new TransferenciaResponse(t.getId(), t.getCofreOrigem().getId(), t.getCofreDestino().getId(),
                t.getValor(), t.getDescricao(), t.getDataHora());
    }
}
