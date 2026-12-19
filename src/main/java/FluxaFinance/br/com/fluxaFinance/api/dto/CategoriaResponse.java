package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import java.time.LocalDate;
import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import java.math.BigDecimal;
import java.time.LocalDateTime;

public record CategoriaResponse(Integer id, String nome, TipoCategoria tipo, BigDecimal valorPlanejado, boolean custoFixo,
                                BigDecimal valorMeta, LocalDate prazoMeta,
                                LocalDateTime metaAtingidaEm, LocalDateTime metaConcluidaEm,
                                Integer cofreId, BigDecimal saldoCofre, BigDecimal maiorSaldoCofre) {
    public static CategoriaResponse from(CategoriaPadrao c, BigDecimal maiorSaldo) {
        var cofre = c.getCofre();
        return new CategoriaResponse(c.getId(), c.getNome(), c.getTipo(), c.getValorPlanejado(), c.isCustoFixo(),
                c.getValorMeta(), c.getPrazoMeta(), c.getMetaAtingidaEm(),
                c.getMetaConcluidaEm(), cofre == null ? null : cofre.getId(),
                cofre == null || cofre.getSaldoAtual() == null ? BigDecimal.ZERO : cofre.getSaldoAtual(),
                maiorSaldo == null ? BigDecimal.ZERO : maiorSaldo);
    }
}
