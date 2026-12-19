package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import java.math.BigDecimal;

public record CofreResponse(Integer id, String nome, String bancoReferencia, BigDecimal saldoAtual,
                            Boolean atualizado, Integer categoriaId) {
    public static CofreResponse from(Cofre c) {
        return new CofreResponse(c.getId(), c.getNome(), c.getBancoReferencia(),
                c.getSaldoAtual() == null ? BigDecimal.ZERO : c.getSaldoAtual(), c.getAtualizado(),
                c.getCategoriaPadrao() == null ? null : c.getCategoriaPadrao().getId());
    }
}
