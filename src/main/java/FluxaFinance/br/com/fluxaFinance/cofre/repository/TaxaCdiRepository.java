package FluxaFinance.br.com.fluxaFinance.cofre.repository;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.TaxaCdi;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TaxaCdiRepository extends JpaRepository<TaxaCdi, LocalDate> {
    List<TaxaCdi> findAllByDataGreaterThanAndDataLessThanOrderByData(LocalDate depoisDe, LocalDate antesDe);
    Optional<TaxaCdi> findFirstByOrderByDataDesc();
}
