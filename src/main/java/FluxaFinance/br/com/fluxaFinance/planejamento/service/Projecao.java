package FluxaFinance.br.com.fluxaFinance.planejamento.service;

import java.math.BigDecimal;
import java.util.List;

/** Estimativa, nunca dado realizado (RF-29). O mês da meta é nulo quando ela não é alcançada. */
public record Projecao(Integer categoriaId, String nome, BigDecimal saldoAtual, BigDecimal valorMeta,
                       BigDecimal contribuicaoAtual, BigDecimal contribuicaoSimulada, List<Ponto> pontos,
                       String metaAtingidaAtual, String metaAtingidaSimulada, List<String> premissas) {
    public record Ponto(String mes, BigDecimal saldoAtual, BigDecimal saldoSimulado) { }
}
