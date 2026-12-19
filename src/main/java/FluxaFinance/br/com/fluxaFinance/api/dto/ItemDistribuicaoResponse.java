package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import java.math.BigDecimal;

public record ItemDistribuicaoResponse(Integer id, Integer categoriaIdHistorico,
                                      String categoriaNome, Integer cofreIdHistorico, BigDecimal valorAtribuido) {
    public static ItemDistribuicaoResponse from(ItemDistribuicao i) {
        return new ItemDistribuicaoResponse(i.getId(), i.getCategoriaId(), i.getCategoriaNome(), i.getCofreIdHistorico(), i.getValorAtribuido());
    }
}
