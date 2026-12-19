package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.VersaoDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.enums.MotivoVersao;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record VersaoDistribuicaoResponse(Integer id, LocalDateTime substituidaEm, MotivoVersao motivo,
                                         BigDecimal valorDisponivel, List<Item> itens) {
    public record Item(Integer categoriaIdHistorico, String categoriaNome, BigDecimal valorAtribuido) { }

    public static VersaoDistribuicaoResponse from(VersaoDistribuicao v) {
        return new VersaoDistribuicaoResponse(v.getId(), v.getSubstituidaEm(), v.getMotivo(), v.getValorDisponivel(),
                v.getItens().stream().map(i -> new Item(i.getCategoriaId(), i.getCategoriaNome(), i.getValorAtribuido())).toList());
    }
}
