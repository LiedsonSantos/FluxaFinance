package FluxaFinance.br.com.fluxaFinance.mes.service;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.TipoMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.MovimentacaoCofreRepository;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.DistribuicaoRepository;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.ItemDistribuicaoRepository;
import FluxaFinance.br.com.fluxaFinance.distribuicao.service.DistribuicaoService;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

@Service
public class ConsolidacaoService {
    private static final BigDecimal CEM = new BigDecimal("100");

    private final DistribuicaoService distribuicaoService;
    private final DistribuicaoRepository distribuicaoRepository;
    private final ItemDistribuicaoRepository itemRepository;
    private final MovimentacaoCofreRepository movimentacaoRepository;
    private final CofreRepository cofreRepository;

    public ConsolidacaoService(DistribuicaoService distribuicaoService, DistribuicaoRepository distribuicaoRepository,
                               ItemDistribuicaoRepository itemRepository, MovimentacaoCofreRepository movimentacaoRepository,
                               CofreRepository cofreRepository) {
        this.distribuicaoService = distribuicaoService;
        this.distribuicaoRepository = distribuicaoRepository;
        this.itemRepository = itemRepository;
        this.movimentacaoRepository = movimentacaoRepository;
        this.cofreRepository = cofreRepository;
    }

    @Transactional(readOnly = true)
    public ResumoMes consolidar(YearMonth mes) {
        return consolidar(mes, movimentacaoRepository.findAllByOrigem(OrigemMovimentacao.MANUAL));
    }

    /** Do mês mais antigo para o atual, incluindo meses sem registros. */
    @Transactional(readOnly = true)
    public List<ResumoMes> ultimosMeses(int quantidade) {
        validarQuantidade(quantidade);
        List<MovimentacaoCofre> manuais = movimentacaoRepository.findAllByOrigem(OrigemMovimentacao.MANUAL);
        List<ResumoMes> meses = new ArrayList<>();
        for (int i = quantidade - 1; i >= 0; i--) meses.add(consolidar(YearMonth.now().minusMonths(i), manuais));
        return meses;
    }

    /** Só os dias com movimento, do mais antigo para o mais novo. Uma distribuição vale pelo que está nela hoje, no dia em que foi feita. */
    @Transactional(readOnly = true)
    public List<MovimentoDoDia> movimentoPorDia(int quantidade) {
        validarQuantidade(quantidade);
        LocalDate inicio = YearMonth.now().minusMonths(quantidade - 1).atDay(1);
        Map<LocalDate, BigDecimal> entradas = new TreeMap<>(), saidas = new TreeMap<>();
        Map<Integer, LocalDate> dias = new LinkedHashMap<>();
        for (Distribuicao d : distribuicaoRepository.findAllByCanceladaEmIsNull()) dias.put(d.getId(), d.getDistribuidoEm().toLocalDate());
        if (!dias.isEmpty())
            for (ItemDistribuicao i : itemRepository.findAllByDistribuicaoIdIn(dias.keySet()))
                entradas.merge(dias.get(i.getDistribuicao().getId()), i.getValorAtribuido(), BigDecimal::add);
        for (MovimentacaoCofre m : movimentacaoRepository.findAllByOrigem(OrigemMovimentacao.MANUAL))
            (m.getTipo() == TipoMovimentacao.ENTRADA ? entradas : saidas).merge(m.getDataHora().toLocalDate(), m.getValor(), BigDecimal::add);
        TreeMap<LocalDate, MovimentoDoDia> resultado = new TreeMap<>();
        for (Map<LocalDate, BigDecimal> lado : List.of(entradas, saidas))
            for (LocalDate dia : lado.keySet())
                if (!dia.isBefore(inicio)) resultado.put(dia, new MovimentoDoDia(dia,
                        entradas.getOrDefault(dia, BigDecimal.ZERO), saidas.getOrDefault(dia, BigDecimal.ZERO)));
        return List.copyOf(resultado.values());
    }

    private static void validarQuantidade(int quantidade) {
        if (quantidade < 1 || quantidade > 36) throw new BusinessRuleException("Escolha entre 1 e 36 meses.");
    }

    @Transactional(readOnly = true)
    public Acumulado acumulado() {
        List<Integer> ids = distribuicaoRepository.findAllByCanceladaEmIsNull().stream().map(Distribuicao::getId).toList();
        BigDecimal distribuido = ids.isEmpty() ? BigDecimal.ZERO : itemRepository.findAllByDistribuicaoIdIn(ids).stream()
                .map(ItemDistribuicao::getValorAtribuido).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal entradas = BigDecimal.ZERO, retiradas = BigDecimal.ZERO;
        for (MovimentacaoCofre m : movimentacaoRepository.findAllByOrigem(OrigemMovimentacao.MANUAL)) {
            if (m.getTipo() == TipoMovimentacao.ENTRADA) entradas = entradas.add(m.getValor());
            else retiradas = retiradas.add(m.getValor());
        }
        BigDecimal rendimento = movimentacaoRepository.findAllByOrigem(OrigemMovimentacao.RENDIMENTO).stream()
                .map(MovimentacaoCofre::getValorComSinal).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal saldo = cofreRepository.findAll().stream().map(Cofre::getSaldoAtual).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Acumulado(distribuido, entradas, retiradas, rendimento, saldo);
    }

    private ResumoMes consolidar(YearMonth mes, List<MovimentacaoCofre> manuais) {
        List<Distribuicao> operacoes = distribuicaoService.listarDistribuicoesDoMes(mes).stream()
                .filter(d -> d.getCanceladaEm() == null).toList();
        BigDecimal informado = operacoes.stream().map(Distribuicao::getValorDisponivel).reduce(BigDecimal.ZERO, BigDecimal::add);

        // Cada categoria tem exatamente um cofre, e o cofre sobrevive à exclusão dela: ele é a chave estável.
        Map<Integer, Linha> linhas = new LinkedHashMap<>();
        if (!operacoes.isEmpty())
            for (ItemDistribuicao item : itemRepository.findAllByDistribuicaoIdIn(operacoes.stream().map(Distribuicao::getId).toList())) {
                Linha linha = linhas.computeIfAbsent(item.getCofreIdHistorico(), id -> new Linha());
                linha.categoriaId = item.getCategoriaId();
                linha.nome = item.getCategoriaNome();
                linha.tipo = item.getCategoriaTipo();
                linha.destinado = linha.destinado.add(item.getValorAtribuido());
            }
        for (MovimentacaoCofre m : manuais) {
            boolean retirada = m.getTipo() == TipoMovimentacao.RETIRADA;
            if (!retirada && !m.isGuardadoNoMes() || !YearMonth.from(m.getDataHora()).equals(mes)) continue;
            Cofre cofre = m.getCofre();
            Linha linha = linhas.computeIfAbsent(cofre.getId(), id -> new Linha());
            if (linha.nome == null) {
                linha.nome = cofre.getNome();
                if (cofre.getCategoriaPadrao() != null) {
                    linha.categoriaId = cofre.getCategoriaPadrao().getId();
                    linha.tipo = cofre.getCategoriaPadrao().getTipo();
                }
            }
            if (retirada) linha.retirado = linha.retirado.add(m.getValor());
            else {
                // Guardado direto no cofre: entrou e já tem destino, então não muda o que está sem destino.
                linha.destinado = linha.destinado.add(m.getValor());
                informado = informado.add(m.getValor());
            }
        }

        BigDecimal distribuido = linhas.values().stream().map(l -> l.destinado).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal retirado = linhas.values().stream().map(l -> l.retirado).reduce(BigDecimal.ZERO, BigDecimal::add);
        List<ResumoMes.CategoriaNoMes> categorias = linhas.entrySet().stream()
                .map(e -> new ResumoMes.CategoriaNoMes(e.getValue().categoriaId, e.getKey(), e.getValue().nome, e.getValue().tipo,
                        e.getValue().destinado, percentual(e.getValue().destinado, distribuido), e.getValue().retirado))
                .sorted(Comparator.comparing(ResumoMes.CategoriaNoMes::destinado).reversed())
                .toList();
        return new ResumoMes(mes.toString(), operacoes.size(), informado, distribuido, informado.subtract(distribuido), retirado, categorias);
    }

    /** Percentuais são apenas informativos: uma casa decimal, arredondamento comercial. */
    public static BigDecimal percentual(BigDecimal parte, BigDecimal total) {
        return total.signum() == 0 ? BigDecimal.ZERO : parte.multiply(CEM).divide(total, 1, RoundingMode.HALF_UP);
    }

    private static class Linha {
        Integer categoriaId;
        String nome;
        TipoCategoria tipo;
        BigDecimal destinado = BigDecimal.ZERO;
        BigDecimal retirado = BigDecimal.ZERO;
    }
}
