package FluxaFinance.br.com.fluxaFinance.planejamento.service;

import java.util.List;

/** O título traz o valor, a justificativa o porquê e a ação o que fazer. O impacto é uma estimativa, nula quando não há o que estimar. */
public record Recomendacao(String tipo, String titulo, String justificativa, List<Dado> dados, String acao, String impacto) {
    public record Dado(String rotulo, String valor) { }
}
