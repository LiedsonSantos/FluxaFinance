package FluxaFinance.br.com.fluxaFinance.relatorio.service;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.util.FileSystemUtils;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Objects;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

/** Transforma a página em PDF com o Edge, sem abrir janela. */
@Component
public class ImpressoraPdf {
    private static final int LIMITE_SEGUNDOS = 60;

    public byte[] imprimir(String html) throws IOException, InterruptedException {
        Path trabalho = Files.createTempDirectory("fluxa-relatorio");
        try {
            for (String nome : new String[]{"fundo.webp", "inter.woff2"})
                try (InputStream origem = new ClassPathResource("relatorio/" + nome).getInputStream()) {
                    Files.copy(origem, trabalho.resolve(nome));
                }
            Path pagina = Files.writeString(trabalho.resolve("pagina.html"), html), pdf = trabalho.resolve("relatorio.pdf");
            Process edge = new ProcessBuilder(edge().toString(), "--headless", "--disable-gpu", "--no-first-run", "--disable-extensions",
                    "--user-data-dir=" + trabalho.resolve("perfil"), "--no-pdf-header-footer", "--print-to-pdf=" + pdf, pagina.toUri().toString())
                    .redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD).start();
            try {
                if (!edge.waitFor(LIMITE_SEGUNDOS, TimeUnit.SECONDS)) throw new IOException("O Edge demorou demais para gerar o PDF.");
            } finally {
                edge.descendants().forEach(ProcessHandle::destroyForcibly);
                edge.destroyForcibly();
            }
            if (!Files.exists(pdf) || Files.size(pdf) == 0) throw new IOException("O Edge não gerou o PDF (código " + edge.exitValue() + ").");
            return Files.readAllBytes(pdf);
        } finally {
            apagar(trabalho);
        }
    }

    private static Path edge() throws IOException {
        return Stream.of("ProgramFiles(x86)", "ProgramFiles").map(System::getenv).filter(Objects::nonNull)
                .map(p -> Path.of(p, "Microsoft", "Edge", "Application", "msedge.exe")).filter(Files::exists).findFirst()
                .orElseThrow(() -> new IOException("O Microsoft Edge não foi encontrado."));
    }

    /** A página tem valores pessoais, então não pode ficar para trás. O Edge às vezes solta os arquivos um instante depois de fechar. */
    private static void apagar(Path pasta) throws IOException, InterruptedException {
        for (int tentativa = 1; ; tentativa++) {
            try {
                FileSystemUtils.deleteRecursively(pasta);
                return;
            } catch (IOException e) {
                if (tentativa == 20) throw e;
                Thread.sleep(250);
            }
        }
    }
}
