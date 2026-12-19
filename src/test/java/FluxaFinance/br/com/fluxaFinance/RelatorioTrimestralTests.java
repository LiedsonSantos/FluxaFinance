package FluxaFinance.br.com.fluxaFinance;

import FluxaFinance.br.com.fluxaFinance.atividade.repository.AcessoRepository;
import FluxaFinance.br.com.fluxaFinance.atividade.repository.AvisoRepository;
import FluxaFinance.br.com.fluxaFinance.atividade.service.AtividadeService;
import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import FluxaFinance.br.com.fluxaFinance.categoria.service.CategoriaService;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.MovimentacaoCofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.service.MovimentacaoCofreService;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.DistribuicaoRepository;
import FluxaFinance.br.com.fluxaFinance.distribuicao.service.DistribuicaoService;
import FluxaFinance.br.com.fluxaFinance.relatorio.service.DadosRelatorio;
import FluxaFinance.br.com.fluxaFinance.relatorio.service.DadosRelatorioService;
import FluxaFinance.br.com.fluxaFinance.relatorio.service.ImpressoraPdf;
import FluxaFinance.br.com.fluxaFinance.relatorio.service.PaginaRelatorio;
import FluxaFinance.br.com.fluxaFinance.relatorio.service.RelatorioTrimestral;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.math.BigDecimal;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Transactional
class RelatorioTrimestralTests {
    private static final YearMonth OUTUBRO = YearMonth.of(2026, 10);
    private static final LocalDate JANEIRO = LocalDate.of(2027, 1, 1);
    private static final String ARQUIVO = "FluxaFinance 2026 - out a dez.pdf";

    @Autowired CategoriaService categorias;
    @Autowired MovimentacaoCofreService movimentacoes;
    @Autowired MovimentacaoCofreRepository movimentacaoRepository;
    @Autowired DistribuicaoService distribuicoes;
    @Autowired DistribuicaoRepository distribuicaoRepository;
    @Autowired DadosRelatorioService dados;
    @Autowired AtividadeService atividade;
    @Autowired AvisoRepository avisos;
    @Autowired AcessoRepository acessos;
    @TempDir Path pasta;

    /** Impressora falsa: grava a própria página no lugar do PDF. */
    private static class Falsa extends ImpressoraPdf {
        int vezes;
        boolean quebrada;
        @Override public byte[] imprimir(String html) throws IOException {
            vezes++;
            if (quebrada) throw new IOException("Edge indisponível");
            return html.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        }
    }

    private final Falsa impressora = new Falsa();
    private RelatorioTrimestral relatorio(Path drive) {
        return new RelatorioTrimestral(dados, impressora, atividade, pasta.resolve("relatorios").toString(), drive == null ? "" : drive.toString(), true);
    }

    private void moverManuaisPara(YearMonth mes) {
        for (MovimentacaoCofre m : movimentacaoRepository.findAllByOrigem(OrigemMovimentacao.MANUAL))
            if (YearMonth.from(m.getDataHora()).equals(YearMonth.now())) m.setDataHora(mes.atDay(5).atTime(12, 0));
        movimentacaoRepository.flush();
    }
    private void distribuir(CategoriaPadrao c, String valor, YearMonth mes) {
        ItemDistribuicao i = new ItemDistribuicao();
        i.setCategoriaId(c.getId());
        i.setValorAtribuido(new BigDecimal(valor));
        Distribuicao d = new Distribuicao();
        d.setValorDisponivel(new BigDecimal(valor));
        d = distribuicoes.confirmarDistribuicao(d, List.of(i));
        d.setDistribuidoEm(mes.atDay(1).atStartOfDay());
        distribuicaoRepository.saveAndFlush(d);
    }
    private CategoriaPadrao comRegistros() {
        CategoriaPadrao mercado = categorias.criarCategoria("Mercado <b>&", TipoCategoria.DESPESA, null);
        distribuir(mercado, "500", OUTUBRO);
        distribuir(mercado, "70", OUTUBRO.minusMonths(1));
        distribuir(mercado, "30", OUTUBRO.plusMonths(3));
        movimentacoes.registrarEntrada(mercado.getCofre().getId(), new BigDecimal("40"), "Por fora");
        moverManuaisPara(OUTUBRO);
        movimentacoes.registrarRetirada(mercado.getCofre().getId(), new BigDecimal("120.50"), "Compra");
        moverManuaisPara(OUTUBRO.plusMonths(2));
        return mercado;
    }

    @Test
    void descobreOTrimestreQueAcabouDePassar() {
        assertThat(RelatorioTrimestral.trimestreAnterior(JANEIRO)).isEqualTo(OUTUBRO);
        assertThat(RelatorioTrimestral.trimestreAnterior(LocalDate.of(2026, 12, 31))).isEqualTo(YearMonth.of(2026, 7));
        assertThat(RelatorioTrimestral.trimestreAnterior(LocalDate.of(2027, 4, 1))).isEqualTo(YearMonth.of(2027, 1));
        assertThat(RelatorioTrimestral.trimestreAnterior(LocalDate.of(2027, 5, 20))).isEqualTo(YearMonth.of(2027, 1));
    }

    @Test
    void somaEntradasEBaixasSoDosTresMeses() {
        comRegistros();
        DadosRelatorio d = dados.buscar(OUTUBRO, 3);
        assertThat(d.linhas()).hasSize(1);
        assertThat(d.entradas().get(0)).isEqualByComparingTo("540");
        assertThat(d.entradas().get(1)).isEqualByComparingTo("0");
        assertThat(d.baixas().get(2)).isEqualByComparingTo("120.50");
        assertThat(d.totalEntradas()).isEqualByComparingTo("540");
        assertThat(d.totalBaixas()).isEqualByComparingTo("120.50");
    }

    @Test
    void transferenciaEntreCofresNaoEEntradaNemBaixa() {
        CategoriaPadrao origem = comRegistros();
        CategoriaPadrao destino = categorias.criarCategoria("Reserva", TipoCategoria.RESERVA, null);
        movimentacoes.transferirSaldo(origem.getCofre().getId(), destino.getCofre().getId(), new BigDecimal("100"), "Guardar");
        for (MovimentacaoCofre m : movimentacaoRepository.findAll()) m.setDataHora(OUTUBRO.atDay(9).atStartOfDay());
        movimentacaoRepository.flush();
        assertThat(dados.buscar(OUTUBRO, 3).linhas()).extracting(DadosRelatorio.Linha::nome).containsExactly("Mercado <b>&");
    }

    @Test
    void nomeDaCategoriaNaoViraCodigoNaPagina() {
        comRegistros();
        String html = PaginaRelatorio.montar(dados.buscar(OUTUBRO, 3), JANEIRO, dados.saldos());
        assertThat(html).contains("Mercado &lt;b&gt;&amp;").doesNotContain("Mercado <b>");
        assertThat(html).contains("540,00", "120,50");
    }

    @Test
    void geraUmaVezENaoSubstituiOArquivo() throws IOException {
        comRegistros();
        RelatorioTrimestral r = relatorio(null);
        r.verificar(JANEIRO);
        Path arquivo = pasta.resolve("relatorios").resolve(ARQUIVO);
        assertThat(arquivo).exists();
        Files.writeString(arquivo, "original");
        r.verificar(JANEIRO.plusDays(1));
        assertThat(arquivo).hasContent("original");
        assertThat(impressora.vezes).isEqualTo(1);
    }

    @Test
    void semRegistrosNaoCriaArquivo() {
        relatorio(null).verificar(JANEIRO);
        assertThat(impressora.vezes).isZero();
        assertThat(pasta.resolve("relatorios")).doesNotExist();
    }

    @Test
    void copiaParaODriveQuandoEleVolta() throws IOException {
        comRegistros();
        Path drive = pasta.resolve("drive");
        RelatorioTrimestral r = relatorio(drive);
        r.verificar(JANEIRO);
        assertThat(pasta.resolve("relatorios").resolve(ARQUIVO)).exists();
        assertThat(drive).doesNotExist();
        Files.createDirectory(drive);
        r.verificar(JANEIRO.plusDays(1));
        assertThat(drive.resolve(ARQUIVO)).exists();
        assertThat(impressora.vezes).isEqualTo(1);
    }

    @Test
    void falhaNaImpressaoNaoDerrubaOProgramaENemDeixaArquivo() {
        comRegistros();
        impressora.quebrada = true;
        RelatorioTrimestral r = relatorio(null);
        r.verificar(JANEIRO);
        assertThat(pasta.resolve("relatorios").resolve(ARQUIVO)).doesNotExist();
        impressora.quebrada = false;
        r.verificar(JANEIRO.plusDays(1));
        assertThat(pasta.resolve("relatorios").resolve(ARQUIVO)).exists();
    }

    @Test
    void edgeGeraUmPdfDeVerdade() throws Exception {
        comRegistros();
        Path pdf = Path.of("target", "relatorio-teste.pdf").toAbsolutePath();
        Files.deleteIfExists(pdf);
        Files.write(pdf, new ImpressoraPdf().imprimir(PaginaRelatorio.montar(dados.buscar(OUTUBRO.minusMonths(1), 5), JANEIRO, dados.saldos())));
        assertThat(Files.readAllBytes(pdf)).startsWith("%PDF-".getBytes());
    }

    @Test
    void relatorioTrimestralViraNotificacao() {
        comRegistros();
        relatorio(pasta.resolve("drive-ausente")).verificar(JANEIRO);
        assertThat(atividade.ultimosAvisos()).extracting("titulo").contains("Relatório de 3 meses salvo", "O Drive não está disponível");
    }

    @Test
    void acessosEAvisosGuardamSoOsMaisRecentes() {
        for (int i = 1; i <= AtividadeService.LIMITE + 5; i++) {
            atividade.registrarAviso("Aviso " + i, null);
            atividade.registrarAcesso("Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537 Edg/140");
        }
        assertThat(atividade.ultimosAvisos()).hasSize(AtividadeService.LIMITE).first().hasFieldOrPropertyWithValue("titulo", "Aviso 35");
        assertThat(avisos.count()).isEqualTo(AtividadeService.LIMITE);
        assertThat(acessos.count()).isEqualTo(AtividadeService.LIMITE);
        assertThat(atividade.ultimosAcessos().getFirst().getAparelho()).isEqualTo("Windows, Edge");
    }

    @Test
    void pdfGeralComecaNoPrimeiroRegistro() {
        comRegistros();
        DadosRelatorio d = dados.tudo();
        assertThat(d.meses().getFirst()).isEqualTo(OUTUBRO.minusMonths(1));
        assertThat(d.meses()).contains(YearMonth.now());
        assertThat(dados.saldos()).singleElement().satisfies(s -> assertThat(s.valor()).isEqualByComparingTo("519.50"));
    }
}
