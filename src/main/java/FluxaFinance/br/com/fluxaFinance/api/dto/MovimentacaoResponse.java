package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.TipoMovimentacao;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record MovimentacaoResponse(Integer id, Integer cofreId, BigDecimal valor, TipoMovimentacao tipo,
                                   OrigemMovimentacao origem, String descricao, LocalDateTime dataHora, Integer transferenciaId) {
    public static MovimentacaoResponse from(MovimentacaoCofre m) {
        return new MovimentacaoResponse(m.getId(), m.getCofre().getId(), m.getValor(), m.getTipo(),
                m.getOrigem(), m.getDescricao(), m.getDataHora(), m.getTransferencia() == null ? null : m.getTransferencia().getId());
    }
}
