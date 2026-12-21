package FluxaFinance.br.com.fluxaFinance.cofre.service;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.TaxaCdi;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.TaxaCdiRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;

/** Guarda no banco as taxas que ainda faltam. */
@Service
public class TaxasCdiService {
    private final TaxaCdiRepository taxas;
    private final CofreRepository cofres;
    private final FonteCdi fonte;

    public TaxasCdiService(TaxaCdiRepository taxas, CofreRepository cofres, FonteCdi fonte) {
        this.taxas = taxas;
        this.cofres = cofres;
        this.fonte = fonte;
    }

    /** Diz se chegou alguma taxa nova. */
    public boolean buscarAte(LocalDate ate) {
        LocalDate de = taxas.findFirstByOrderByDataDesc().map(TaxaCdi::getData)
                .or(() -> cofres.findAll().stream().map(Cofre::getRendeuAte).filter(Objects::nonNull).min(LocalDate::compareTo))
                .orElse(ate).plusDays(1);
        if (de.isAfter(ate)) return false;
        List<TaxaCdi> novas = fonte.buscar(de, ate).stream().filter(t -> !t.getData().isBefore(de) && !t.getData().isAfter(ate)).toList();
        // Uma taxa absurda (erro na origem) não pode virar saldo.
        if (novas.stream().anyMatch(t -> t.getValor().signum() < 0 || t.getValor().compareTo(BigDecimal.ONE) >= 0))
            throw new IllegalStateException("Taxa do CDI fora do esperado");
        taxas.saveAll(novas);
        return !novas.isEmpty();
    }
}
