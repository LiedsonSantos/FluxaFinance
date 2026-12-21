package FluxaFinance.br.com.fluxaFinance.cofre.repository;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.DepositoCofre;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;

public interface DepositoCofreRepository extends JpaRepository<DepositoCofre, Integer> {
    List<DepositoCofre> findAllByCofreIdOrderByDataAscIdAsc(Integer cofreId);
    @EntityGraph(attributePaths = "cofre")
    List<DepositoCofre> findAllByCofreIdIn(Collection<Integer> cofreIds);
}
