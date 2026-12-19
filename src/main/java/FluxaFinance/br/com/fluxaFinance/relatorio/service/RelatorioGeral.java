package FluxaFinance.br.com.fluxaFinance.relatorio.service;

import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.LocalDate;

/** PDF pedido na tela: todos os meses com registros, até o atual, e o saldo dos cofres hoje. */
@Service
public class RelatorioGeral {
    private static final Logger log = LoggerFactory.getLogger(RelatorioGeral.class);
    private final DadosRelatorioService dados;
    private final ImpressoraPdf impressora;

    public RelatorioGeral(DadosRelatorioService dados, ImpressoraPdf impressora) { this.dados = dados; this.impressora = impressora; }

    public synchronized byte[] gerar() throws InterruptedException {
        String pagina = PaginaRelatorio.montar(dados.tudo(), LocalDate.now(), dados.saldos());
        try {
            return impressora.imprimir(pagina);
        } catch (IOException e) {
            log.warn("Não foi possível gerar o PDF geral. Causa: {}", e.toString());
            throw new BusinessRuleException("Não foi possível gerar o PDF. Confira se o Microsoft Edge está instalado neste computador e tente de novo.");
        }
    }
}
