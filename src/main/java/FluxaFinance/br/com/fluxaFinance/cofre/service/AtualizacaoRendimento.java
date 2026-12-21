package FluxaFinance.br.com.fluxaFinance.cofre.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

/** Mantém o rendimento em dia sozinho. Sem internet, o que falta entra na próxima vez. */
@Component
public class AtualizacaoRendimento {
    private static final Logger log = LoggerFactory.getLogger(AtualizacaoRendimento.class);
    private final RendimentoService rendimento;
    private final TaxasCdiService taxas;
    private final boolean automatico;

    public AtualizacaoRendimento(RendimentoService rendimento, TaxasCdiService taxas, @Value("${fluxa.rendimento.automatico}") boolean automatico) {
        this.rendimento = rendimento;
        this.taxas = taxas;
        this.automatico = automatico;
    }

    // Ao abrir, antes do relatório trimestral, e a cada hora: o programa pode ficar aberto por vários dias.
    @EventListener(ApplicationReadyEvent.class)
    @Order(0)
    @Scheduled(cron = "0 5 * * * *")
    public void executar() {
        if (automatico) atualizar(LocalDate.now());
    }

    public synchronized void atualizar(LocalDate hoje) {
        try {
            // Primeiro sem rede: um cofre antigo começa a render hoje mesmo que a consulta falhe.
            rendimento.aplicarEmTodos(hoje);
            if (taxas.buscarAte(hoje.minusDays(1))) rendimento.aplicarEmTodos(hoje);
        } catch (RuntimeException e) {
            log.warn("O rendimento dos cofres não foi atualizado. Nova tentativa em uma hora. Causa: {}", e.toString());
        }
    }
}
