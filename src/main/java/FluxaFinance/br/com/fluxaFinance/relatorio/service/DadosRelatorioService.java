package FluxaFinance.br.com.fluxaFinance.relatorio.service;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.TipoMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.MovimentacaoCofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.DistribuicaoRepository;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.mes.service.ConsolidacaoService;
import FluxaFinance.br.com.fluxaFinance.mes.service.ResumoMes;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.IntStream;
import java.util.stream.Stream;

@Service
public class DadosRelatorioService {
    private final ConsolidacaoService consolidacao;
    private final MovimentacaoCofreRepository movimentacoes;
    private final DistribuicaoRepository distribuicoes;
    private final CofreRepository cofres;

    public DadosRelatorioService(ConsolidacaoService consolidacao, MovimentacaoCofreRepository movimentacoes,
                                 DistribuicaoRepository distribuicoes, CofreRepository cofres) {
        this.consolidacao = consolidacao;
        this.movimentacoes = movimentacoes;
        this.distribuicoes = distribuicoes;
        this.cofres = cofres;
    }

    /** Entrada é o que foi destinado no mês mais o saldo anterior informado com a categoria; baixa é o gasto ou retirado. Transferências não contam (RF-22). */
    @Transactional(readOnly = true)
    public DadosRelatorio buscar(YearMonth inicio, int quantidade) {
        List<YearMonth> meses = IntStream.range(0, quantidade).mapToObj(inicio::plusMonths).toList();
        // O cofre é a chave: continua o mesmo se a categoria mudar de nome ou for excluída. Vale o nome mais recente.
        Map<Integer, DadosRelatorio.Linha> linhas = new HashMap<>();
        for (int i = 0; i < quantidade; i++)
            for (ResumoMes.CategoriaNoMes c : consolidacao.consolidar(meses.get(i)).categorias()) {
                DadosRelatorio.Linha anterior = linhas.getOrDefault(c.cofreId(), vazia(c.nome(), quantidade));
                anterior.entradas().set(i, c.destinado());
                anterior.baixas().set(i, c.retirado());
                linhas.put(c.cofreId(), new DadosRelatorio.Linha(c.nome(), anterior.entradas(), anterior.baixas(), anterior.rendimentos()));
            }
        for (MovimentacaoCofre m : movimentacoes.findAllByOrigem(OrigemMovimentacao.MANUAL)) {
            int i = meses.indexOf(YearMonth.from(m.getDataHora()));
            if (i < 0 || m.getTipo() != TipoMovimentacao.ENTRADA || m.isGuardadoNoMes()) continue;
            List<BigDecimal> entradas = linhas.computeIfAbsent(m.getCofre().getId(), id -> vazia(m.getCofre().getNome(), quantidade)).entradas();
            entradas.set(i, entradas.get(i).add(m.getValor()));
        }
        // O rendimento fica à parte: não é dinheiro destinado, mas sem ele o total não fecha com o saldo.
        for (MovimentacaoCofre m : movimentacoes.findAllByOrigem(OrigemMovimentacao.RENDIMENTO)) {
            int i = meses.indexOf(YearMonth.from(m.getDataHora()));
            if (i < 0) continue;
            List<BigDecimal> rendimentos = linhas.computeIfAbsent(m.getCofre().getId(), id -> vazia(m.getCofre().getNome(), quantidade)).rendimentos();
            rendimentos.set(i, rendimentos.get(i).add(m.getValorComSinal()));
        }
        return new DadosRelatorio(meses, linhas.values().stream()
                .sorted(Comparator.comparing(DadosRelatorio.Linha::nome, String.CASE_INSENSITIVE_ORDER)).toList());
    }

    /** Do primeiro registro até o mês atual. */
    @Transactional(readOnly = true)
    public DadosRelatorio tudo() {
        YearMonth atual = YearMonth.now();
        YearMonth primeiro = Stream.concat(distribuicoes.findAllByCanceladaEmIsNull().stream().map(Distribuicao::getDistribuidoEm),
                        movimentacoes.findAllByOrigem(OrigemMovimentacao.MANUAL).stream().map(MovimentacaoCofre::getDataHora))
                .map(YearMonth::from).min(Comparator.naturalOrder())
                .orElseThrow(() -> new BusinessRuleException("Ainda não há entradas nem baixas para colocar no PDF."));
        return buscar(primeiro, Math.max(1, (int) ChronoUnit.MONTHS.between(primeiro, atual) + 1));
    }

    /** Cofres em uso, ou que ainda guardam dinheiro. */
    @Transactional(readOnly = true)
    public List<DadosRelatorio.Saldo> saldos() {
        return cofres.findAll().stream().filter(c -> c.getCategoriaPadrao() != null || c.getSaldoAtual().signum() != 0)
                .map(c -> new DadosRelatorio.Saldo(c.getNome(), c.getSaldoAtual()))
                .sorted(Comparator.comparing(DadosRelatorio.Saldo::nome, String.CASE_INSENSITIVE_ORDER)).toList();
    }

    private static DadosRelatorio.Linha vazia(String nome, int quantidade) {
        return new DadosRelatorio.Linha(nome, new ArrayList<>(Collections.nCopies(quantidade, BigDecimal.ZERO)),
                new ArrayList<>(Collections.nCopies(quantidade, BigDecimal.ZERO)),
                new ArrayList<>(Collections.nCopies(quantidade, BigDecimal.ZERO)));
    }
}
