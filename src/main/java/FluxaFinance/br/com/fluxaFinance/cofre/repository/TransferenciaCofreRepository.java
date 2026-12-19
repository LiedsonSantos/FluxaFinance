package FluxaFinance.br.com.fluxaFinance.cofre.repository;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.TransferenciaCofre;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.List;

public interface TransferenciaCofreRepository extends JpaRepository<TransferenciaCofre, Integer> {
    @Override @EntityGraph(attributePaths = {"cofreOrigem", "cofreDestino"})
    Optional<TransferenciaCofre> findById(Integer id);
    @Override @EntityGraph(attributePaths = {"cofreOrigem", "cofreDestino"})
    List<TransferenciaCofre> findAll();
}
