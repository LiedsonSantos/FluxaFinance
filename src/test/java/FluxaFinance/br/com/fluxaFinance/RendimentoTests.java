package FluxaFinance.br.com.fluxaFinance;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import FluxaFinance.br.com.fluxaFinance.categoria.service.CategoriaService;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.DepositoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.TaxaCdi;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.*;
import FluxaFinance.br.com.fluxaFinance.cofre.service.*;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.service.DistribuicaoService;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.mes.service.ConsolidacaoService;
import FluxaFinance.br.com.fluxaFinance.relatorio.service.DadosRelatorioService;
import FluxaFinance.br.com.fluxaFinance.relatorio.service.PaginaRelatorio;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Os valores esperados foram calculados fora do programa. */
@SpringBootTest
@Transactional
class RendimentoTests {
    private static final LocalDate HOJE = LocalDate.now();
    private static final BigDecimal TAXA = new BigDecimal("0.050788");

    @Autowired CategoriaService categorias;
    @Autowired MovimentacaoCofreService movimentacoes;
    @Autowired RendimentoService rendimento;
    @Autowired DistribuicaoService distribuicoes;
    @Autowired ConsolidacaoService consolidacao;
    @Autowired DadosRelatorioService relatorio;
    @Autowired CofreRepository cofres;
    @Autowired DepositoCofreRepository depositos;
    @Autowired TaxaCdiRepository taxas;
    @Autowired MovimentacaoCofreRepository historico;

    private static BigDecimal rs(String v) { return new BigDecimal(v); }
    private CategoriaPadrao nova(String nome) { return categorias.criarCategoria(nome, TipoCategoria.RESERVA, null); }
    private static Integer id(CategoriaPadrao c) { return c.getCofre().getId(); }
    private BigDecimal saldo(CategoriaPadrao c) { return cofres.findById(id(c)).orElseThrow().getSaldoAtual(); }
    private List<DepositoCofre> lotes(CategoriaPadrao c) { return depositos.findAllByCofreIdOrderByDataAscIdAsc(id(c)); }
    /** Um cofre com um depósito feito há tantos dias, que ainda não rendeu nada. */
    private CategoriaPadrao comDeposito(String nome, String valor, int diasAtras) {
        CategoriaPadrao c = nova(nome);
        movimentacoes.registrarEntrada(id(c), rs(valor), "Depósito");
        envelhecer(c, diasAtras);
        return c;
    }
    private void envelhecer(CategoriaPadrao c, int dias) {
        lotes(c).forEach(d -> d.setData(HOJE.minusDays(dias)));
        c.getCofre().setRendeuAte(HOJE.minusDays(dias + 1));
        depositos.flush();
    }
    private void taxasDosUltimos(int dias) {
        for (int i = dias; i >= 1; i--) taxas.save(new TaxaCdi(HOJE.minusDays(i), TAXA));
        taxas.flush();
    }
    private List<MovimentacaoCofre> rendimentos() { return historico.findAllByOrigem(OrigemMovimentacao.RENDIMENTO); }

    @Test
    void rende102PorCentoDoCdiJaSemOImposto() {
        var c = comDeposito("Reserva", "1000", 21);
        taxasDosUltimos(21);
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1008.47");
        assertThat(rendimentos()).hasSize(21);
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).as("o mesmo dia não rende duas vezes").isEqualByComparingTo("1008.47");
    }

    @Test
    void aTaxaDeHojeSoEntraAmanhaEODepositoDeHojeNaoRendeOPassado() {
        var c = nova("Reserva");
        movimentacoes.registrarEntrada(id(c), rs("1000"), "Depósito");
        c.getCofre().setRendeuAte(HOJE.minusDays(5));
        taxasDosUltimos(4);
        taxas.saveAndFlush(new TaxaCdi(HOJE, TAXA));
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1000");
        rendimento.aplicarEmTodos(HOJE.plusDays(1));
        assertThat(saldo(c)).isEqualByComparingTo("1000.40");
    }

    @Test
    void impostoCaiQuandoODepositoEnvelhece() {
        var c = comDeposito("Reserva", "1000", 182);
        c.getCofre().setRendeuAte(HOJE.minusDays(3));
        taxasDosUltimos(2);
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1000.83");
    }

    @Test
    void rendimentoMenorQueUmCentavoNaoSePerde() {
        var c = comDeposito("Moedas", "1", 40);
        taxasDosUltimos(40);
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1.02");
    }

    @Test
    void saldoLivreNuncaRende() {
        var c = nova("Reserva");
        Distribuicao d = new Distribuicao();
        d.setValorDisponivel(rs("5000"));
        ItemDistribuicao i = new ItemDistribuicao();
        i.setCategoriaId(c.getId());
        i.setValorAtribuido(rs("1000"));
        distribuicoes.confirmarDistribuicao(d, List.of(i));
        var livre = categorias.buscarSaldoLivre().orElseThrow();
        livre.getCofre().setRendeuAte(HOJE.minusDays(30));
        taxasDosUltimos(20);
        rendimento.aplicarEmTodos(HOJE.plusDays(1));
        assertThat(saldo(livre)).isEqualByComparingTo("4000");
        assertThat(lotes(livre)).isEmpty();
        assertThatThrownBy(() -> rendimento.definirPercentual(id(livre), rs("102"))).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> rendimento.igualarAoBanco(id(livre), rs("4001"))).isInstanceOf(BusinessRuleException.class);
        movimentacoes.transferirSaldo(id(livre), id(c), rs("500"), null);
        assertThat(lotes(c)).hasSize(2);
        assertThat(saldo(livre)).isEqualByComparingTo("3500");
    }

    @Test
    void percentualZeroPara_eVoltarNaoCobraOTempoParado() {
        var c = comDeposito("Reserva", "1000", 10);
        rendimento.definirPercentual(id(c), rs("0"));
        taxasDosUltimos(10);
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1000");
        rendimento.definirPercentual(id(c), rs("100"));
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1000");
        assertThatThrownBy(() -> rendimento.definirPercentual(id(c), rs("201"))).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void zerarComRendimentoPendenteNaoDeixaCentavos() {
        var c = comDeposito("Reserva", "1000", 21);
        taxasDosUltimos(21);
        assertThat(movimentacoes.zerarCofre(id(c), null).getValor()).isEqualByComparingTo("1008.47");
        assertThat(saldo(c)).isEqualByComparingTo("0");
        assertThat(lotes(c)).isEmpty();
        rendimento.aplicarEmTodos(HOJE.plusDays(1));
        assertThat(saldo(c)).isEqualByComparingTo("0");
    }

    @Test
    void excluirComRendimentoPendenteLevaTudoParaODestino() {
        var c = comDeposito("Reserva", "1000", 21);
        var destino = nova("Destino");
        taxasDosUltimos(21);
        Integer cofre = id(c);
        categorias.excluirCategoria(c.getId(), destino.getId());
        assertThat(cofres.findById(cofre).orElseThrow().getSaldoAtual()).isEqualByComparingTo("0");
        assertThat(saldo(destino)).isEqualByComparingTo("1008.47");
    }

    @Test
    void gastoUsaODepositoAntigoEODesfazerUsaONovo() {
        var c = comDeposito("Reserva", "100", 5);
        ItemDistribuicao i = new ItemDistribuicao();
        i.setCategoriaId(c.getId());
        i.setValorAtribuido(rs("50"));
        Distribuicao d = new Distribuicao();
        d.setValorDisponivel(rs("50"));
        d = distribuicoes.confirmarDistribuicao(d, List.of(i));
        distribuicoes.cancelarDistribuicao(d.getId());
        assertThat(lotes(c)).singleElement().satisfies(l -> assertThat(l.getData()).isEqualTo(HOJE.minusDays(5)));
        movimentacoes.registrarEntrada(id(c), rs("50"), "Depósito");
        movimentacoes.registrarRetirada(id(c), rs("100"), "Compra");
        assertThat(lotes(c)).singleElement().satisfies(l -> assertThat(l.getData()).isEqualTo(HOJE));
        assertThat(saldo(c)).isEqualByComparingTo("50");
    }

    @Test
    void rendimentoContaParaAMetaMasNaoComoDestinado() {
        var c = comDeposito("Reserva", "1000", 21);
        categorias.definirMeta(c.getId(), rs("1008"), null);
        var antes = consolidacao.consolidar(YearMonth.now());
        taxasDosUltimos(21);
        rendimento.aplicarEmTodos(HOJE);
        assertThat(c.getMetaAtingidaEm()).isNotNull();
        var depois = consolidacao.consolidar(YearMonth.now());
        assertThat(depois.totalDistribuido()).isEqualByComparingTo(antes.totalDistribuido());
        assertThat(depois.valorInformado()).isEqualByComparingTo(antes.valorInformado());
        var t = consolidacao.acumulado();
        assertThat(t.rendimento()).isEqualByComparingTo("8.47");
        assertThat(t.totalDistribuido().add(t.entradasManuais()).add(t.rendimento()).subtract(t.totalRetirado())).isEqualByComparingTo(t.saldoCofres());
    }

    @Test
    void igualarAoBancoAcertaParaCimaEParaBaixo() {
        var c = comDeposito("Reserva", "1000", 5);
        rendimento.igualarAoBanco(id(c), rs("1008.40"));
        assertThat(saldo(c)).isEqualByComparingTo("1008.40");
        assertThat(rendimento.rendidoNoSaldo(List.of(id(c))).get(id(c))).isEqualByComparingTo("8.40");
        rendimento.igualarAoBanco(id(c), rs("1005"));
        assertThat(saldo(c)).isEqualByComparingTo("1005");
        assertThatThrownBy(() -> rendimento.igualarAoBanco(id(c), rs("900"))).hasMessageContaining("Registre o gasto");
        assertThat(saldo(c)).isEqualByComparingTo("1005");
        assertThat(consolidacao.acumulado().totalRetirado()).isEqualByComparingTo("0");
        assertThatThrownBy(() -> rendimento.igualarAoBanco(id(nova("Vazia")), rs("10"))).hasMessageContaining("Planilha");
    }

    @Test
    void acertoParaBaixoPodeTirarTodoORendimento() {
        var c = comDeposito("Reserva", "1000", 5);
        rendimento.igualarAoBanco(id(c), rs("1008.40"));
        rendimento.igualarAoBanco(id(c), rs("1000"));
        assertThat(saldo(c)).isEqualByComparingTo("1000");
    }

    @Test
    void acertoTiraTodoORendimentoArredondadoParaCima() {
        var c = comDeposito("Reserva", "1000", 20);
        taxasDosUltimos(20);
        rendimento.aplicarEmTodos(HOJE);
        BigDecimal rendeu = saldo(c).subtract(rs("1000"));
        assertThat(rendimento.rendidoNoSaldo(List.of(id(c))).get(id(c))).isEqualByComparingTo(rendeu);
        rendimento.igualarAoBanco(id(c), rs("1000"));
        assertThat(saldo(c)).isEqualByComparingTo("1000");
    }

    @Test
    void cofreAntigoComecaARenderHoje() {
        var c = comDeposito("Antigo", "1000", 30);
        depositos.deleteAll(lotes(c));
        Cofre cofre = c.getCofre();
        cofre.setPercentualCdi(null);
        cofre.setRendeuAte(null);
        cofres.saveAndFlush(cofre);
        taxasDosUltimos(10);
        rendimento.aplicarEmTodos(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1000");
        assertThat(cofre.getPercentualCdi()).isEqualByComparingTo("102");
        taxas.saveAndFlush(new TaxaCdi(HOJE, TAXA));
        rendimento.aplicarEmTodos(HOJE.plusDays(1));
        assertThat(saldo(c)).isEqualByComparingTo("1000.40");
    }

    @Test
    void semInternetNadaQuebraEDepoisRecuperaOsDias() {
        var c = comDeposito("Reserva", "1000", 21);
        List<LocalDate> pedidos = new ArrayList<>();
        boolean[] fora = {true};
        FonteCdi fonte = new FonteCdi() {
            @Override public List<TaxaCdi> buscar(LocalDate de, LocalDate ate) {
                pedidos.add(de);
                if (fora[0]) throw new IllegalStateException("sem rede");
                return de.datesUntil(ate.plusDays(1)).map(d -> new TaxaCdi(d, TAXA)).toList();
            }
        };
        var atualizacao = new AtualizacaoRendimento(rendimento, new TaxasCdiService(taxas, cofres, fonte), true);
        atualizacao.atualizar(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1000");
        fora[0] = false;
        atualizacao.atualizar(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1008.47");
        atualizacao.atualizar(HOJE);
        assertThat(pedidos).as("com tudo em dia, não consulta de novo").hasSize(2);
    }

    @Test
    void taxaAbsurdaNaoViraSaldo() {
        var c = comDeposito("Reserva", "1000", 3);
        FonteCdi fonte = new FonteCdi() {
            @Override public List<TaxaCdi> buscar(LocalDate de, LocalDate ate) { return List.of(new TaxaCdi(ate, rs("13.65"))); }
        };
        new AtualizacaoRendimento(rendimento, new TaxasCdiService(taxas, cofres, fonte), true).atualizar(HOJE);
        assertThat(saldo(c)).isEqualByComparingTo("1000");
        assertThat(taxas.count()).isZero();
    }

    @Test
    void relatorioMostraORendimentoSeparado() {
        var c = comDeposito("Reserva", "1000", 5);
        var semRendimento = relatorio.buscar(YearMonth.now(), 1);
        assertThat(PaginaRelatorio.montar(semRendimento, HOJE, List.of())).doesNotContain("<h2>Rendimento");
        rendimento.igualarAoBanco(id(c), rs("1008.40"));
        var d = relatorio.buscar(YearMonth.now(), 1);
        assertThat(d.rendimentos().getFirst()).isEqualByComparingTo("8.40");
        assertThat(d.totalEntradas()).isEqualByComparingTo(semRendimento.totalEntradas());
        assertThat(PaginaRelatorio.montar(d, HOJE, List.of())).contains("<h2>Rendimento", "8,40");
    }

    @Test
    void aEstimativaUsaAUltimaTaxaPublicada() {
        assertThat(rendimento.ultimaTaxa()).isEmpty();
        taxas.save(new TaxaCdi(HOJE.minusDays(2), rs("0.01")));
        taxas.saveAndFlush(new TaxaCdi(HOJE.minusDays(1), TAXA));
        assertThat(rendimento.ultimaTaxa()).hasValueSatisfying(t -> assertThat(t.getValor()).isEqualByComparingTo(TAXA));
    }
}
