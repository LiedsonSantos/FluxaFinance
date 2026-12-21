package FluxaFinance.br.com.fluxaFinance;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import FluxaFinance.br.com.fluxaFinance.categoria.repository.CategoriaPadraoRepository;
import FluxaFinance.br.com.fluxaFinance.categoria.service.AjusteTiposNoBanco;
import FluxaFinance.br.com.fluxaFinance.categoria.service.CategoriaService;
import FluxaFinance.br.com.fluxaFinance.categoria.service.HistoricoCategoriaService;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.TipoMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.service.CofreService;
import FluxaFinance.br.com.fluxaFinance.cofre.service.MovimentacaoCofreService;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.DistribuicaoRepository;
import FluxaFinance.br.com.fluxaFinance.distribuicao.service.DistribuicaoService;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.exceptions.ResourceNotFoundException;
import FluxaFinance.br.com.fluxaFinance.mes.service.ConsolidacaoService;
import FluxaFinance.br.com.fluxaFinance.mes.service.ResumoMes;
import FluxaFinance.br.com.fluxaFinance.planejamento.service.PlanejamentoService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Cada teste roda numa transação desfeita no fim, com o banco em memória. */
@SpringBootTest
@Transactional
class RegrasFinanceirasTests {
    @Autowired CategoriaService categorias;
    @Autowired CategoriaPadraoRepository categoriaRepository;
    @Autowired HistoricoCategoriaService historico;
    @Autowired CofreService cofres;
    @Autowired MovimentacaoCofreService movimentacoes;
    @Autowired DistribuicaoService distribuicoes;
    @Autowired DistribuicaoRepository distribuicaoRepository;
    @Autowired ConsolidacaoService consolidacao;
    @Autowired PlanejamentoService planejamento;
    @Autowired EntityManager em;

    private static BigDecimal rs(String v) { return new BigDecimal(v); }
    private CategoriaPadrao nova(String nome) { return nova(nome, TipoCategoria.DESPESA, null); }
    private CategoriaPadrao nova(String nome, TipoCategoria tipo, String planejado) {
        return categorias.criarCategoria(nome, tipo, planejado == null ? null : rs(planejado));
    }
    private BigDecimal saldo(CategoriaPadrao c) { return cofres.consultarSaldo(c.getCofre().getId()); }
    private static ItemDistribuicao item(CategoriaPadrao c, String valor) {
        ItemDistribuicao i = new ItemDistribuicao();
        i.setCategoriaId(c.getId());
        i.setValorAtribuido(rs(valor));
        return i;
    }
    private Distribuicao distribuir(String valor, ItemDistribuicao... itens) {
        Distribuicao d = new Distribuicao();
        d.setValorDisponivel(rs(valor));
        return distribuicoes.confirmarDistribuicao(d, List.of(itens));
    }
    private Distribuicao distribuirMesPassado(String valor, ItemDistribuicao... itens) {
        Distribuicao d = distribuir(valor, itens);
        d.setDistribuidoEm(YearMonth.now().minusMonths(1).atDay(1).atTime(12, 0));
        return distribuicaoRepository.save(d);
    }
    private BigDecimal maiorSaldo(CategoriaPadrao c) {
        em.flush();
        return movimentacoes.maioresSaldos(List.of(c.getCofre().getId())).get(c.getCofre().getId());
    }

    @Test
    void maiorSaldoContinuaDepoisDaRetiradaERecomecaQuandoOCofreEsvazia() {
        CategoriaPadrao c = nova("Mercado");
        Integer cofre = c.getCofre().getId();
        movimentacoes.registrarEntrada(cofre, rs("1000"), "Depósito");
        movimentacoes.registrarRetirada(cofre, rs("700"), "Compra");
        assertThat(saldo(c)).isEqualByComparingTo("300");
        assertThat(maiorSaldo(c)).isEqualByComparingTo("1000");
        movimentacoes.registrarRetirada(cofre, rs("300"), "Compra");
        assertThat(maiorSaldo(c)).isEqualByComparingTo("0");
        movimentacoes.registrarEntrada(cofre, rs("50"), "Depósito");
        assertThat(maiorSaldo(c)).isEqualByComparingTo("50");
    }

    @Test
    void desfazerDistribuicaoNaoContaComoGastoNoMaiorSaldo() {
        CategoriaPadrao c = nova("Mercado");
        distribuir("100", item(c, "100"));
        Distribuicao errada = distribuir("900", item(c, "900"));
        distribuicoes.cancelarDistribuicao(errada.getId());
        assertThat(maiorSaldo(c)).isEqualByComparingTo("100");
    }

    private CategoriaPadrao livre() { return categorias.buscarSaldoLivre().orElseThrow(); }

    @Test
    void saldoLivre_nasceNaPrimeiraSobraEAcumulaSempreNaMesma() {
        var mercado = nova("Mercado");
        distribuir("100", item(mercado, "100"));
        assertThat(categorias.buscarSaldoLivre()).as("sem sobra, não existe").isEmpty();
        distribuir("500", item(mercado, "300"));
        distribuir("100", item(mercado, "50"));
        assertThat(categorias.listarCategorias()).filteredOn(c -> c.getTipo() == TipoCategoria.SALDO_LIVRE).hasSize(1);
        assertThat(saldo(livre())).isEqualByComparingTo("250");
        assertThat(linha(mesAtual(), livre().getId()).tipo()).isEqualTo(TipoCategoria.SALDO_LIVRE);
        assertThat(mesAtual().totalDistribuido()).isEqualByComparingTo("700");
        assertThat(mesAtual().naoAlocado()).isEqualByComparingTo("0");
        movimentacoes.registrarRetirada(livre().getCofre().getId(), rs("40"), "Cinema");
        assertThat(saldo(livre())).isEqualByComparingTo("210");
    }

    @Test
    void saldoLivre_acompanhaEdicaoECancelamento() {
        var mercado = nova("Mercado");
        var d = distribuir("500", item(mercado, "300"));
        distribuicoes.editarDistribuicao(d.getId(), rs("500"), List.of(item(mercado, "450")));
        assertThat(saldo(livre())).isEqualByComparingTo("50");
        distribuicoes.editarDistribuicao(d.getId(), rs("500"), List.of(item(mercado, "500")));
        assertThat(saldo(livre())).isEqualByComparingTo("0");
        assertThat(distribuicoes.listarItensDaDistribuicao(d.getId())).hasSize(1);
        distribuicoes.editarDistribuicao(d.getId(), rs("600"), List.of(item(mercado, "500"), item(livre(), "10")));
        assertThat(saldo(livre())).as("vale a sobra, não o valor enviado").isEqualByComparingTo("100");
        distribuicoes.cancelarDistribuicao(d.getId());
        assertThat(saldo(livre())).isEqualByComparingTo("0");
    }

    @Test
    void saldoLivre_jaGastoBloqueiaAReducao() {
        var mercado = nova("Mercado");
        var d = distribuir("500", item(mercado, "300"));
        movimentacoes.registrarRetirada(livre().getCofre().getId(), rs("150"), null);
        assertThatThrownBy(() -> distribuicoes.editarDistribuicao(d.getId(), rs("500"), List.of(item(mercado, "400"))))
                .isInstanceOf(BusinessRuleException.class).hasMessageContaining("Saldo livre");
    }

    @Test
    void saldoLivre_naoSeCriaEditaNemExcluiEFicaForaDaProposta() {
        var mercado = nova("Mercado");
        distribuir("500", item(mercado, "300"));
        Integer id = livre().getId();
        assertThatThrownBy(() -> nova("Outro", TipoCategoria.SALDO_LIVRE, null)).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> categorias.atualizarCategoria(mercado.getId(), "Mercado", TipoCategoria.SALDO_LIVRE, null, null)).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> categorias.atualizarCategoria(id, "X", TipoCategoria.DESPESA, null, null)).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> categorias.definirMeta(id, rs("10"))).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> categorias.excluirCategoria(id, mercado.getId())).isInstanceOf(BusinessRuleException.class);
        assertThat(planejamento.propor(rs("100")).itens()).extracting(i -> i.categoriaId()).containsExactly(mercado.getId());
    }

    /** O banco de quem já usava o programa: a coluna só aceita os 3 tipos antigos. */
    @Test
    void bancoAntigoPassaAAceitarOSaldoLivreSemPerderDados() {
        var jdbc = new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:antigo;DB_CLOSE_DELAY=-1", "sa", ""));
        jdbc.execute("create table categoria_padrao (id int, tipo enum('DESPESA','OBJETIVO','RESERVA') not null)");
        jdbc.execute("create table item_distribuicao (id int, categoria_tipo enum('DESPESA','OBJETIVO','RESERVA') not null)");
        jdbc.execute("create table movimentacao_cofre (id int, origem enum('AJUSTE_DISTRIBUICAO','DISTRIBUICAO','MANUAL','TRANSFERENCIA') not null)");
        jdbc.execute("insert into movimentacao_cofre values (1,'MANUAL')");
        jdbc.execute("insert into categoria_padrao values (1,'DESPESA'),(2,'OBJETIVO'),(3,'RESERVA')");
        var ajuste = new AjusteTiposNoBanco(jdbc);
        ajuste.run(null);
        ajuste.run(null);
        jdbc.execute("insert into categoria_padrao values (4,'SALDO_LIVRE')");
        jdbc.execute("insert into item_distribuicao values (1,'SALDO_LIVRE')");
        jdbc.execute("insert into movimentacao_cofre values (2,'RENDIMENTO')");
        assertThat(jdbc.queryForObject("select cast(origem as varchar) from movimentacao_cofre where id = 1", String.class)).isEqualTo("MANUAL");
        assertThat(jdbc.queryForList("select cast(tipo as varchar) from categoria_padrao order by id", String.class))
                .containsExactly("DESPESA", "OBJETIVO", "RESERVA", "SALDO_LIVRE");
        assertThatThrownBy(() -> jdbc.execute("insert into categoria_padrao values (5,null)")).isInstanceOf(DataAccessException.class);
    }

    private ResumoMes mesAtual() { return consolidacao.consolidar(YearMonth.now()); }
    private static ResumoMes.CategoriaNoMes linha(ResumoMes mes, Integer categoriaId) {
        return mes.categorias().stream().filter(x -> categoriaId.equals(x.categoriaId())).findFirst().orElseThrow();
    }

    @Test
    void exemploDoPrd_retiradaNaoReduzOTotalDoMes() {
        var alimentacao = nova("Alimentação");
        distribuir("200", item(alimentacao, "200"));
        distribuir("150", item(alimentacao, "100"));
        movimentacoes.registrarRetirada(alimentacao.getCofre().getId(), rs("80"), "Mercado");

        ResumoMes mes = mesAtual();
        assertThat(linha(mes, alimentacao.getId()).destinado()).isEqualByComparingTo("300");
        assertThat(linha(mes, alimentacao.getId()).retirado()).isEqualByComparingTo("80");
        assertThat(mes.naoAlocado()).isEqualByComparingTo("0");
        assertThat(saldo(livre())).isEqualByComparingTo("50");
        assertThat(mes.operacoes()).isEqualTo(2);
        assertThat(saldo(alimentacao)).isEqualByComparingTo("220");
    }

    @Test
    void viradaDoMes_zeraOControleMasNaoOCofre() {
        var lazer = nova("Lazer");
        distribuirMesPassado("300", item(lazer, "300"));
        List<ResumoMes> meses = consolidacao.ultimosMeses(2);
        assertThat(meses.get(0).totalDistribuido()).isEqualByComparingTo("300");
        assertThat(meses.get(1).totalDistribuido()).isEqualByComparingTo("0");
        assertThat(saldo(lazer)).isEqualByComparingTo("300");
    }

    @Test
    void distribuicaoAcimaDoDisponivelENegada() {
        var a = nova("A");
        assertThatThrownBy(() -> distribuir("100", item(a, "60"), item(a, "40.01"))).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> distribuir("100", item(a, "0"))).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> distribuir("100", item(a, "1.001"))).isInstanceOf(BusinessRuleException.class);
        assertThat(distribuir("100", item(a, "60"), item(a, "40")).getId()).isNotNull();
    }

    @Test
    void retiradaNuncaDeixaOCofreNegativo() {
        var a = nova("A");
        distribuir("10", item(a, "10"));
        assertThatThrownBy(() -> movimentacoes.registrarRetirada(a.getCofre().getId(), rs("10.01"), null)).isInstanceOf(BusinessRuleException.class);
        assertThat(saldo(a)).isEqualByComparingTo("10");
    }

    @Test
    void editar_levaSoADiferencaAosCofresEGuardaAVersao() {
        var a = nova("A");
        var b = nova("B");
        var c = nova("C");
        var d = distribuir("500", item(a, "200"), item(b, "100"));
        distribuicoes.editarDistribuicao(d.getId(), rs("600"), List.of(item(a, "150"), item(c, "250")));

        assertThat(saldo(a)).isEqualByComparingTo("150");
        assertThat(saldo(b)).isEqualByComparingTo("0");
        assertThat(saldo(c)).isEqualByComparingTo("250");
        ResumoMes mes = mesAtual();
        assertThat(mes.totalDistribuido()).as("com os 200 que sobraram").isEqualByComparingTo("600");
        assertThat(mes.totalRetirado()).as("ajuste não é gasto").isEqualByComparingTo("0");
        var versoes = distribuicoes.listarVersoes(d.getId());
        assertThat(versoes).hasSize(1);
        assertThat(versoes.getFirst().getValorDisponivel()).isEqualByComparingTo("500");
        assertThat(versoes.getFirst().getItens()).as("A, B e a sobra").hasSize(3);
    }

    @Test
    void editar_semMudancaNaoMovimentaOCofre() {
        var a = nova("A");
        var d = distribuir("100", item(a, "60"));
        distribuicoes.editarDistribuicao(d.getId(), rs("120"), List.of(item(a, "60.00")));
        assertThat(movimentacoes.listarMovimentacoes(a.getCofre().getId())).hasSize(1);
    }

    @Test
    void alteracaoEBloqueadaSeODinheiroJaSaiu() {
        var a = nova("A");
        var d = distribuir("100", item(a, "100"));
        movimentacoes.registrarRetirada(a.getCofre().getId(), rs("80"), null);
        assertThatThrownBy(() -> distribuicoes.editarDistribuicao(d.getId(), rs("100"), List.of(item(a, "50")))).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> distribuicoes.cancelarDistribuicao(d.getId())).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void mesAnteriorNaoPodeSerAlterado() {
        var a = nova("A");
        var d = distribuirMesPassado("100", item(a, "100"));
        assertThatThrownBy(() -> distribuicoes.editarDistribuicao(d.getId(), rs("100"), List.of(item(a, "50")))).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> distribuicoes.cancelarDistribuicao(d.getId())).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void cancelar_desfazOCofreESaiDosTotais() {
        var a = nova("A");
        var d = distribuir("100", item(a, "100"));
        distribuicoes.cancelarDistribuicao(d.getId());
        assertThat(saldo(a)).isEqualByComparingTo("0");
        assertThat(mesAtual().totalDistribuido()).isEqualByComparingTo("0");
        assertThat(distribuicoes.buscarDistribuicaoPorId(d.getId()).getCanceladaEm()).isNotNull();
        assertThatThrownBy(() -> distribuicoes.cancelarDistribuicao(d.getId())).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void ajusteReabreAMetaENuncaAConclui() {
        var viagem = nova("Viagem", TipoCategoria.OBJETIVO, null);
        categorias.definirMeta(viagem.getId(), rs("100"));
        var d = distribuir("100", item(viagem, "100"));
        assertThat(viagem.getMetaAtingidaEm()).isNotNull();
        distribuicoes.cancelarDistribuicao(d.getId());
        assertThat(viagem.getMetaAtingidaEm()).isNull();
        assertThat(viagem.getMetaConcluidaEm()).isNull();
    }

    @Test
    void cicloDaMeta_atingeConcluiESaiAposUmMes() {
        var viagem = nova("Viagem", TipoCategoria.OBJETIVO, null);
        Integer id = viagem.getId(), cofreId = viagem.getCofre().getId();
        categorias.definirMeta(id, rs("2000"));
        distribuir("1999.99", item(viagem, "1999.99"));
        assertThat(viagem.getMetaAtingidaEm()).isNull();
        distribuir("0.01", item(viagem, "0.01"));
        assertThat(viagem.getMetaAtingidaEm()).isNotNull();
        assertThat(movimentacoes.zerarCofre(cofreId, null).getTipo()).isEqualTo(TipoMovimentacao.RETIRADA);
        assertThat(viagem.getMetaConcluidaEm()).isNotNull();
        assertThatThrownBy(() -> distribuir("10", item(viagem, "10"))).isInstanceOf(BusinessRuleException.class);

        assertThat(categorias.excluirCategoriasConcluidasVencidas()).as("ainda no prazo").isZero();
        viagem.setMetaConcluidaEm(LocalDateTime.now().minusMonths(1).minusMinutes(1));
        var cofre = cofres.buscarCofrePorId(cofreId);
        cofre.setSaldoAtual(rs("0.01"));
        assertThat(categorias.excluirCategoriasConcluidasVencidas()).as("cofre com saldo bloqueia").isZero();
        cofre.setSaldoAtual(BigDecimal.ZERO);
        assertThat(categorias.excluirCategoriasConcluidasVencidas()).isEqualTo(1);
        em.flush();
        em.clear();
        assertThat(categoriaRepository.findById(id)).isEmpty();
        assertThat(historico.listarHistorico().getFirst().getNome()).isEqualTo("Viagem");
        assertThat(movimentacoes.listarMovimentacoes(cofreId)).hasSize(3);
        assertThat(linha(mesAtual(), id).destinado()).isEqualByComparingTo("2000");
    }

    @Test
    void excluirComSaldo_exigeDestinoETransfereTudo() {
        var a = nova("A");
        var b = nova("B");
        var d = distribuir("100", item(a, "100"));
        assertThatThrownBy(() -> categorias.excluirCategoria(a.getId())).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> categorias.excluirCategoria(a.getId(), a.getId())).isInstanceOf(BusinessRuleException.class);
        categorias.excluirCategoria(a.getId(), b.getId());
        em.flush();
        assertThat(saldo(b)).isEqualByComparingTo("100");
        assertThat(movimentacoes.listarMovimentacoes(b.getCofre().getId()).getFirst().getOrigem()).isEqualTo(OrigemMovimentacao.TRANSFERENCIA);
        assertThatThrownBy(() -> categorias.buscarCategoriaPorId(a.getId())).isInstanceOf(ResourceNotFoundException.class);
        // O valor da categoria excluída é preservado, mas as outras ainda podem mudar.
        assertThatThrownBy(() -> distribuicoes.cancelarDistribuicao(d.getId())).isInstanceOf(BusinessRuleException.class);
        distribuicoes.editarDistribuicao(d.getId(), rs("120"), List.of(item(a, "100"), item(b, "20")));
        assertThat(saldo(b)).isEqualByComparingTo("120");
    }

    @Test
    void acumuladoFechaComOSaldoSemContarTransferenciaDuasVezes() {
        var a = nova("A");
        var b = nova("B");
        var d = distribuir("300", item(a, "300"));
        movimentacoes.registrarEntrada(b.getCofre().getId(), rs("50"), "Já tinha");
        movimentacoes.transferirSaldo(a.getCofre().getId(), b.getCofre().getId(), rs("120"), null);
        movimentacoes.registrarRetirada(b.getCofre().getId(), rs("30.10"), null);
        distribuicoes.editarDistribuicao(d.getId(), rs("300"), List.of(item(a, "250")));
        var t = consolidacao.acumulado();
        assertThat(t.totalDistribuido()).isEqualByComparingTo("300");
        assertThat(t.saldoCofres()).isEqualByComparingTo("319.90");
        assertThat(t.totalDistribuido().add(t.entradasManuais()).subtract(t.totalRetirado())).isEqualByComparingTo(t.saldoCofres());
    }

    @Test
    void movimentoPorDiaNaoContaTransferenciaNemCorrecao() {
        var a = nova("A");
        var b = nova("B");
        distribuirMesPassado("500", item(a, "500"));
        var editada = distribuir("300", item(a, "300"));
        var desfeita = distribuir("70", item(b, "70"));
        movimentacoes.registrarEntrada(b.getCofre().getId(), rs("50"), null);
        movimentacoes.transferirSaldo(a.getCofre().getId(), b.getCofre().getId(), rs("120"), null);
        movimentacoes.registrarRetirada(b.getCofre().getId(), rs("30.10"), null);
        distribuicoes.editarDistribuicao(editada.getId(), rs("300"), List.of(item(a, "250")));
        distribuicoes.cancelarDistribuicao(desfeita.getId());

        var dias = consolidacao.movimentoPorDia(2);
        assertThat(dias).hasSize(2);
        assertThat(dias.get(0).dia()).isEqualTo(YearMonth.now().minusMonths(1).atDay(1));
        assertThat(dias.get(0).entradas()).isEqualByComparingTo("500");
        assertThat(dias.get(0).saidas()).isEqualByComparingTo("0");
        assertThat(dias.get(1).entradas()).as("300 da distribuição e 50 guardados").isEqualByComparingTo("350");
        assertThat(dias.get(1).saidas()).isEqualByComparingTo("30.10");
        assertThat(consolidacao.movimentoPorDia(1)).hasSize(1);
        assertThatThrownBy(() -> consolidacao.movimentoPorDia(0)).isInstanceOf(BusinessRuleException.class);
    }

    @Test
    void renomearNaoReescreveOHistorico() {
        var a = nova("Antigo");
        distribuir("10", item(a, "10"));
        categorias.atualizarCategoria(a.getId(), "Novo", TipoCategoria.RESERVA, null, null);
        var linha = linha(mesAtual(), a.getId());
        assertThat(linha.nome()).isEqualTo("Antigo");
        assertThat(linha.tipo()).isEqualTo(TipoCategoria.DESPESA);
    }

    @Test
    void proposta_respeitaPrioridadeELimiteSemGravarNada() {
        var reserva = nova("Reserva", TipoCategoria.RESERVA, "500");
        var mercado = nova("Mercado", TipoCategoria.DESPESA, "800");
        var viagem = categorias.criarCategoria("Viagem", TipoCategoria.OBJETIVO, null, rs("1000"),
                YearMonth.now().plusMonths(2).atEndOfMonth(), rs("100"));
        var p = planejamento.propor(rs("1200"));
        assertThat(p.itens()).extracting(i -> i.categoriaId()).containsExactly(mercado.getId(), viagem.getId(), reserva.getId());
        assertThat(p.itens().get(0).valorSugerido()).isEqualByComparingTo("800");
        assertThat(p.itens().get(1).valorSugerido()).as("900 em 3 meses").isEqualByComparingTo("300");
        assertThat(p.itens().get(2).valorSugerido()).isEqualByComparingTo("100");
        assertThat(p.saldoRestante()).isEqualByComparingTo("0");
        assertThat(p.itens()).allSatisfy(i -> assertThat(i.justificativa()).isNotBlank());
        assertThat(saldo(mercado)).isEqualByComparingTo("0");

        distribuir("800", item(mercado, "800"));
        assertThat(planejamento.propor(rs("1200")).itens().getFirst().valorSugerido()).as("já destinado é descontado").isEqualByComparingTo("0");
    }

    private CategoriaPadrao fixa(String nome, String valor) {
        return categorias.criarCategoria(nome, TipoCategoria.DESPESA, rs(valor), true, null, null, null);
    }

    @Test
    void custoFixo_vemPrimeiroEEntraSoComOQueFalta() {
        var mercado = nova("Mercado", TipoCategoria.DESPESA, "800");
        var celular = fixa("Celular", "30");
        var p = planejamento.propor(rs("500"));
        assertThat(p.itens()).extracting(i -> i.categoriaId()).containsExactly(celular.getId(), mercado.getId());
        assertThat(p.itens().getFirst().valorSugerido()).isEqualByComparingTo("30");
        assertThat(p.itens().getFirst().justificativa()).contains("Custo fixo");
        distribuir("10", item(celular, "10"));
        assertThat(planejamento.propor(rs("500")).itens().getFirst().valorSugerido()).isEqualByComparingTo("20");
    }

    @Test
    void custoFixo_podeSerEditadoEExigeDespesaComValor() {
        var celular = fixa("Celular", "30");
        Integer id = celular.getId();
        assertThat(categorias.atualizarCategoria(id, "Celular", TipoCategoria.DESPESA, rs("35"), null).isCustoFixo()).as("sem informar, continua").isTrue();
        assertThat(celular.getValorPlanejado()).isEqualByComparingTo("35");
        assertThatThrownBy(() -> categorias.atualizarCategoria(id, "Celular", TipoCategoria.DESPESA, null, true)).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> categorias.atualizarCategoria(id, "Celular", TipoCategoria.RESERVA, rs("35"), true)).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> fixa("Internet", "0")).isInstanceOf(BusinessRuleException.class);
        assertThat(categorias.atualizarCategoria(id, "Celular", TipoCategoria.DESPESA, rs("35"), false).isCustoFixo()).isFalse();
    }

    @Test
    void custoFixo_naoRecebeConselhoDeReduzir() {
        var aluguel = fixa("Aluguel", "900");
        distribuir("1000", item(aluguel, "900"), item(nova("Lazer"), "100"));
        assertThat(planejamento.recomendar()).extracting(x -> x.tipo()).doesNotContain("CATEGORIA_PESADA");
    }

    @Test
    void projecao_calculaSemRendimento() {
        var viagem = categorias.criarCategoria("Viagem", TipoCategoria.OBJETIVO, rs("100"), rs("1000"), null, rs("250"));
        var p = planejamento.projetar(viagem.getId(), rs("250"), 12);
        assertThat(p.pontos()).hasSize(13);
        assertThat(p.pontos().getLast().saldoAtual()).isEqualByComparingTo("1450");
        assertThat(p.metaAtingidaAtual()).isEqualTo(YearMonth.now().plusMonths(8).toString());
        assertThat(p.metaAtingidaSimulada()).isEqualTo(YearMonth.now().plusMonths(3).toString());
        assertThat(planejamento.projetar(viagem.getId(), BigDecimal.ZERO, 1).metaAtingidaSimulada()).isNull();
    }

    @Test
    void recomendacoes_explicamOsDados() {
        var mercado = nova("Mercado");
        var lazer = nova("Lazer");
        categorias.criarCategoria("Viagem", TipoCategoria.OBJETIVO, rs("10"), rs("1000"), LocalDate.now().plusMonths(1), null);
        distribuirMesPassado("100", item(mercado, "100"));
        distribuir("200", item(mercado, "120"), item(lazer, "30"));
        var r = planejamento.recomendar();
        assertThat(r).extracting(x -> x.tipo()).containsExactlyInAnyOrder("META_APERTADA", "DESTINADO_ACIMA", "VALOR_LIVRE");
        assertThat(r).allSatisfy(x -> {
            assertThat(x.justificativa()).isNotBlank();
            assertThat(x.dados()).isNotEmpty();
            assertThat(x.acao()).isNotBlank();
        });
    }

    private List<String> tiposSugeridos() { return planejamento.recomendar().stream().map(x -> x.tipo()).toList(); }

    @Test
    void recomendacao_custoFixoQueFaltaVemPrimeiroComOValor() {
        var aluguel = fixa("Aluguel", "900");
        var celular = fixa("Celular", "30");
        distribuir("500", item(aluguel, "500"));
        var r = planejamento.recomendar().getFirst();
        assertThat(r.tipo()).isEqualTo("CUSTO_FIXO_FALTA");
        assertThat(r.titulo()).contains("430,00");
        assertThat(r.dados()).hasSize(2);
        assertThat(r.acao()).contains("próxima distribuição");
        var sobra = distribuir("600", item(aluguel, "1"));
        assertThat(planejamento.recomendar().getFirst().acao()).as("usa o dinheiro parado").contains("599,00");
        distribuicoes.cancelarDistribuicao(sobra.getId());
        distribuir("430", item(aluguel, "400"), item(celular, "30"));
        assertThat(tiposSugeridos()).doesNotContain("CUSTO_FIXO_FALTA");
    }

    @Test
    void recomendacao_metaEmDiaNaoRecebeAviso() {
        var viagem = categorias.criarCategoria("Viagem", TipoCategoria.OBJETIVO, null, rs("900"), YearMonth.now().plusMonths(2).atEndOfMonth(), null);
        assertThat(tiposSugeridos()).containsExactly("META_APERTADA");
        distribuir("300", item(viagem, "300"));
        assertThat(tiposSugeridos()).as("300 por mês em 3 meses fecha os 900").isEmpty();
    }

    @Test
    void recomendacao_metaDizQuantoPassarAGuardar() {
        var viagem = categorias.criarCategoria("Viagem", TipoCategoria.OBJETIVO, rs("100"), rs("900"), YearMonth.now().plusMonths(2).atEndOfMonth(), null);
        assertThat(planejamento.recomendar().getFirst().titulo()).contains("600,00");
        assertThat(planejamento.recomendar().getFirst().acao()).contains("300,00");
        distribuir("100", item(viagem, "100"));
        assertThat(planejamento.recomendar().getFirst().acao()).as("800 nos 2 meses que restam").contains("400,00");
    }

    @Test
    void recomendacao_saidaDoCofreNaoEDaCategoria() {
        var mercado = nova("Mercado", TipoCategoria.DESPESA, "800");
        distribuir("800", item(mercado, "800"));
        movimentacoes.registrarRetirada(mercado.getCofre().getId(), rs("500"), null);
        assertThat(linha(mesAtual(), mercado.getId()).destinado()).isEqualByComparingTo("800");
        assertThat(tiposSugeridos()).isEmpty();
        distribuir("50", item(mercado, "50"));
        assertThat(planejamento.recomendar()).singleElement().satisfies(x -> {
            assertThat(x.tipo()).isEqualTo("DESTINADO_ACIMA");
            assertThat(x.titulo()).contains("50,00");
        });
    }

    @Test
    void guardarNoCofre_contaNaCategoriaNaqueleMes() {
        var mercado = nova("Mercado");
        distribuir("500", item(mercado, "200"));
        movimentacoes.registrarEntrada(mercado.getCofre().getId(), rs("150"), null);
        movimentacoes.registrarRetirada(mercado.getCofre().getId(), rs("80"), null);
        assertThat(linha(mesAtual(), mercado.getId()).destinado()).isEqualByComparingTo("350");
        assertThat(mesAtual().totalDistribuido()).isEqualByComparingTo("650");
        assertThat(mesAtual().valorInformado()).isEqualByComparingTo("650");
        assertThat(saldo(livre())).as("guardar não usa o Saldo livre").isEqualByComparingTo("300");
        assertThat(saldo(mercado)).isEqualByComparingTo("270");
        assertThat(consolidacao.consolidar(YearMonth.now().minusMonths(1)).categorias()).isEmpty();
    }

    @Test
    void categoriaECofre_andamJuntosNosDoisSentidosEmTodosOsTipos() {
        for (TipoCategoria tipo : TipoCategoria.values()) {
            if (tipo == TipoCategoria.SALDO_LIVRE) continue;
            var c = nova(tipo.name(), tipo, null);
            distribuir("100", item(c, "100"));
            assertThat(saldo(c)).as("destinar a %s entra no cofre", tipo).isEqualByComparingTo("100");
            movimentacoes.registrarEntrada(c.getCofre().getId(), rs("40"), null);
            assertThat(linha(mesAtual(), c.getId()).destinado()).as("guardar no cofre de %s conta no mês", tipo).isEqualByComparingTo("140");
            assertThat(saldo(c)).isEqualByComparingTo("140");
        }
    }

    @Test
    void guardarNoCofre_semDistribuicaoTambemConta_masSaldoAnteriorETransferenciaNao() {
        var viagem = categorias.criarCategoria("Viagem", TipoCategoria.OBJETIVO, null, rs("1000"), null, rs("400"));
        var mercado = nova("Mercado");
        assertThat(mesAtual().categorias()).isEmpty();
        movimentacoes.registrarEntrada(viagem.getCofre().getId(), rs("50"), "Extra");
        movimentacoes.transferirSaldo(viagem.getCofre().getId(), mercado.getCofre().getId(), rs("100"), null);
        assertThat(mesAtual().categorias()).singleElement().satisfies(l -> {
            assertThat(l.nome()).isEqualTo("Viagem");
            assertThat(l.destinado()).isEqualByComparingTo("50");
        });
    }

    @Test
    void recomendacao_ignoraCategoriaExcluida() {
        var antiga = nova("Antiga");
        var outra = nova("Outra");
        distribuirMesPassado("100", item(antiga, "100"));
        distribuir("300", item(antiga, "300"));
        assertThat(tiposSugeridos()).contains("DESTINADO_ACIMA");
        categorias.excluirCategoria(antiga.getId(), outra.getId());
        em.flush();
        em.clear();
        assertThat(tiposSugeridos()).isEmpty();
    }

    @Test
    void recomendacao_pesoUsaOQueEntrouNoMes() {
        var lazer = nova("Lazer");
        var curso = nova("Curso");
        var d = distribuir("1000", item(lazer, "300"), item(curso, "100"));
        assertThat(tiposSugeridos()).as("30% do que entrou, e nada faltando no mês").isEmpty();
        distribuicoes.editarDistribuicao(d.getId(), rs("1000"), List.of(item(lazer, "600"), item(curso, "400")));
        assertThat(planejamento.recomendar()).singleElement().satisfies(x -> assertThat(x.acao()).contains("400,00"));
    }

    @Test
    void recomendacao_valorLivreDizParaOndeIr() {
        var mercado = nova("Mercado", TipoCategoria.DESPESA, "800");
        distribuir("1000", item(mercado, "600"));
        var r = planejamento.recomendar().stream().filter(x -> x.tipo().equals("VALOR_LIVRE")).findFirst().orElseThrow();
        assertThat(r.dados()).singleElement().satisfies(x -> {
            assertThat(x.rotulo()).isEqualTo("Mercado");
            assertThat(x.valor()).contains("200,00");
        });
        assertThat(r.acao()).as("sobra depois do plano").contains("200,00");
    }

    @Test
    void media_contaAnualNaoViraContaDeTodoMes() {
        var mercado = nova("Mercado");
        var ipva = nova("IPVA");
        distribuirMesPassado("100", item(mercado, "100"));
        var d = distribuir("1300", item(mercado, "100"), item(ipva, "1200"));
        d.setDistribuidoEm(YearMonth.now().minusMonths(2).atDay(1).atTime(12, 0));
        em.flush();
        var p = planejamento.propor(rs("5000"));
        assertThat(p.itens()).filteredOn(i -> i.nome().equals("IPVA")).singleElement()
                .satisfies(i -> assertThat(i.valorSugerido()).isEqualByComparingTo("600"));
    }

    @Test
    void semDados_nadaQuebra() {
        assertThat(consolidacao.ultimosMeses(6)).hasSize(6);
        assertThatThrownBy(() -> consolidacao.ultimosMeses(0)).isInstanceOf(BusinessRuleException.class);
        assertThatThrownBy(() -> consolidacao.ultimosMeses(37)).isInstanceOf(BusinessRuleException.class);
        assertThat(planejamento.recomendar()).isEmpty();
        assertThat(planejamento.propor(rs("10")).saldoRestante()).isEqualByComparingTo("10");
    }
}
