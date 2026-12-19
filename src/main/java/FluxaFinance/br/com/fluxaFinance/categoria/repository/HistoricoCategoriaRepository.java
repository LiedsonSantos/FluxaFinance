package FluxaFinance.br.com.fluxaFinance.categoria.repository;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.HistoricoCategoria;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface HistoricoCategoriaRepository extends JpaRepository<HistoricoCategoria, Integer> {
    @EntityGraph(attributePaths = "cofre")
    List<HistoricoCategoria> findAllByOrderByExcluidaEmDesc();
}
