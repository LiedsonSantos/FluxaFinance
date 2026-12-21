package FluxaFinance.br.com.fluxaFinance.relatorio.service;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.List;
import java.util.function.Function;
import java.util.stream.IntStream;

/** Entradas e baixas de meses seguidos. Cada lista de valores segue a ordem de {@code meses}. */
public record DadosRelatorio(List<YearMonth> meses, List<Linha> linhas) {
    public record Linha(String nome, List<BigDecimal> entradas, List<BigDecimal> baixas, List<BigDecimal> rendimentos) { }

    public record Saldo(String nome, BigDecimal valor) { }

    public List<BigDecimal> entradas() { return porMes(Linha::entradas); }
    public List<BigDecimal> baixas() { return porMes(Linha::baixas); }
    public List<BigDecimal> rendimentos() { return porMes(Linha::rendimentos); }
    public BigDecimal totalEntradas() { return somar(entradas()); }
    public BigDecimal totalBaixas() { return somar(baixas()); }

    static BigDecimal somar(List<BigDecimal> valores) { return valores.stream().reduce(BigDecimal.ZERO, BigDecimal::add); }

    private List<BigDecimal> porMes(Function<Linha, List<BigDecimal>> lado) {
        return IntStream.range(0, meses.size()).mapToObj(i -> somar(linhas.stream().map(l -> lado.apply(l).get(i)).toList())).toList();
    }
}
