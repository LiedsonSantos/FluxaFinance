package FluxaFinance.br.com.fluxaFinance.planejamento.service;

import java.util.List;

/** O impacto é nulo quando não há estimativa a mostrar. */
public record Recomendacao(String tipo, String titulo, String justificativa, List<Dado> dados, String impacto) {
    public record Dado(String rotulo, String valor) { }
}
