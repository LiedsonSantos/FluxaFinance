package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.HistoricoCategoria;
import FluxaFinance.br.com.fluxaFinance.categoria.enums.MotivoExclusaoCategoria;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record HistoricoCategoriaResponse(Integer id, Integer categoriaIdOriginal, String nome,
        BigDecimal valorMeta, LocalDateTime metaAtingidaEm, LocalDateTime metaConcluidaEm,
        LocalDateTime excluidaEm, MotivoExclusaoCategoria motivoExclusao, Integer cofreId, BigDecimal saldoCofre) {
    public static HistoricoCategoriaResponse from(HistoricoCategoria h) {
        return new HistoricoCategoriaResponse(h.getId(), h.getCategoriaIdOriginal(), h.getNome(), h.getValorMeta(),
                h.getMetaAtingidaEm(), h.getMetaConcluidaEm(), h.getExcluidaEm(), h.getMotivoExclusao(),
                h.getCofre().getId(), h.getCofre().getSaldoAtual());
    }
}
