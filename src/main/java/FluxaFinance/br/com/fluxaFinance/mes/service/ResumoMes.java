package FluxaFinance.br.com.fluxaFinance.mes.service;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;

import java.math.BigDecimal;
import java.util.List;

/** Visão consolidada de um mês (RF-20): distribuições e o que foi guardado direto nos cofres. As distribuições individuais continuam preservadas. */
public record ResumoMes(String mes, int operacoes, BigDecimal valorInformado, BigDecimal totalDistribuido,
                        BigDecimal naoAlocado, BigDecimal totalRetirado, List<CategoriaNoMes> categorias) {

    /** categoriaId e tipo são nulos quando o mês só teve retirada de um cofre sem categoria atual. */
    public record CategoriaNoMes(Integer categoriaId, Integer cofreId, String nome, TipoCategoria tipo,
                                 BigDecimal destinado, BigDecimal percentual, BigDecimal retirado) { }
}
