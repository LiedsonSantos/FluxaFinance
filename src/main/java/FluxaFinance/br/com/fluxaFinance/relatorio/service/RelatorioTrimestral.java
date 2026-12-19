package FluxaFinance.br.com.fluxaFinance.relatorio.service;

import FluxaFinance.br.com.fluxaFinance.atividade.service.AtividadeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;

/** A cada trimestre encerrado, guarda um PDF com as entradas e as baixas dos três meses. Nunca substitui um arquivo existente. */
@Component
public class RelatorioTrimestral {
    private static final Logger log = LoggerFactory.getLogger(RelatorioTrimestral.class);
    private static final DateTimeFormatter MES = DateTimeFormatter.ofPattern("MMM", Locale.of("pt", "BR"));
    private static final int MESES = 3;

    private final DadosRelatorioService dados;
    private final ImpressoraPdf impressora;
    private final AtividadeService atividade;
    private final Path pasta;
    private final Path drive;
    private final boolean automatico;

    public RelatorioTrimestral(DadosRelatorioService dados, ImpressoraPdf impressora, AtividadeService atividade,
                               @Value("${fluxa.relatorios.pasta}") String pasta,
                               @Value("${fluxa.relatorios.drive}") String drive, @Value("${fluxa.relatorios.automatico}") boolean automatico) {
        this.dados = dados;
        this.impressora = impressora;
        this.atividade = atividade;
        this.pasta = Path.of(pasta).toAbsolutePath().normalize();
        this.drive = drive.isBlank() ? null : Path.of(drive);
        this.automatico = automatico;
    }

    // Ao abrir e uma vez por dia: o programa pode estar fechado na virada do trimestre, ou aberto por vários dias.
    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "0 10 3 * * *")
    public void executar() {
        if (automatico) verificar(LocalDate.now());
    }

    /** Uma falha aqui só vai para o registro: o relatório é tentado de novo na próxima verificação. */
    public synchronized void verificar(LocalDate hoje) {
        YearMonth inicio = trimestreAnterior(hoje);
        Path arquivo = pasta.resolve(nomeDoArquivo(inicio));
        try {
            if (!Files.exists(arquivo)) {
                DadosRelatorio d = dados.buscar(inicio, MESES);
                if (d.linhas().isEmpty()) return;
                Files.createDirectories(pasta);
                Path parte = parte(arquivo);
                Files.write(parte, impressora.imprimir(PaginaRelatorio.montar(d, hoje, List.of())));
                Files.move(parte, arquivo);
                log.info("Relatório dos últimos 3 meses salvo em {}", arquivo);
                avisar("Relatório de 3 meses salvo", arquivo.getFileName().toString());
            }
            if (drive != null) copiarParaODrive(arquivo);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (Exception e) {
            log.warn("Não foi possível guardar o relatório dos últimos 3 meses. Nova tentativa na próxima verificação. Causa: {}", e.toString());
            avisar("O relatório de 3 meses não foi salvo", "Uma nova tentativa é feita ao abrir o programa e uma vez por dia.");
        }
    }

    private void copiarParaODrive(Path arquivo) throws IOException {
        Path copia = drive.resolve(arquivo.getFileName().toString());
        if (Files.exists(copia)) return;
        if (!Files.isDirectory(drive)) {
            log.warn("A pasta do Drive não está disponível: {}. O relatório continua em {}", drive, arquivo);
            avisar("O Drive não está disponível", "O relatório ficou na pasta relatorios deste computador.");
            return;
        }
        Path parte = parte(copia);
        Files.copy(arquivo, parte);
        Files.move(parte, copia);
        log.info("Relatório copiado para o Drive: {}", copia);
    }

    private void avisar(String titulo, String detalhe) {
        try {
            atividade.registrarAviso(titulo, detalhe);
        } catch (RuntimeException e) {
            log.warn("A notificação não foi guardada. Causa: {}", e.toString());
        }
    }

    /** Nome provisório: o arquivo só recebe o nome final quando está completo. */
    private static Path parte(Path arquivo) throws IOException {
        Path parte = arquivo.resolveSibling(arquivo.getFileName() + ".parte");
        Files.deleteIfExists(parte);
        return parte;
    }

    /** Primeiro mês do último trimestre encerrado: jan–mar, abr–jun, jul–set ou out–dez. */
    public static YearMonth trimestreAnterior(LocalDate hoje) {
        return YearMonth.of(hoje.getYear(), (hoje.getMonthValue() - 1) / 3 * 3 + 1).minusMonths(3);
    }

    private static String nomeDoArquivo(YearMonth inicio) {
        return "FluxaFinance %d - %s a %s.pdf".formatted(inicio.getYear(), abreviado(inicio), abreviado(inicio.plusMonths(2)));
    }
    private static String abreviado(YearMonth mes) { return mes.format(MES).replace(".", ""); }
}
