package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record DistribuicaoResponse(Integer id, LocalDateTime distribuidoEm, LocalDateTime atualizadaEm,
                                   LocalDateTime canceladaEm, BigDecimal valorDisponivel,
                                   BigDecimal totalDistribuido, BigDecimal saldoRestante,
                                   List<ItemDistribuicaoResponse> itens) {
    public static DistribuicaoResponse from(Distribuicao d, List<ItemDistribuicaoResponse> itens) {
        BigDecimal total = itens.stream().map(ItemDistribuicaoResponse::valorAtribuido)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new DistribuicaoResponse(d.getId(), d.getDistribuidoEm(), d.getAtualizadaEm(), d.getCanceladaEm(), d.getValorDisponivel(), total,
                d.getValorDisponivel().subtract(total), List.copyOf(itens));
    }
}
