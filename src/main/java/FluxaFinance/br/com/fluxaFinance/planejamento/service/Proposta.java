package FluxaFinance.br.com.fluxaFinance.planejamento.service;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;

import java.math.BigDecimal;
import java.util.List;

/** Sugestão revisável: nada é gravado até o usuário confirmar uma distribuição (RF-16 a RF-18). */
public record Proposta(BigDecimal valorDisponivel, BigDecimal totalSugerido, BigDecimal saldoRestante,
                       List<ItemProposta> itens, List<String> criterios) {
    public record ItemProposta(Integer categoriaId, String nome, TipoCategoria tipo, BigDecimal valorSugerido,
                               BigDecimal percentual, String justificativa) { }
}
