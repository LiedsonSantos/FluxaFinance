package FluxaFinance.br.com.fluxaFinance.cofre.repository;

import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface MovimentacaoCofreRepository extends JpaRepository<MovimentacaoCofre, Integer> {
    @EntityGraph(attributePaths = {"cofre", "transferencia"})
    List<MovimentacaoCofre> findAllByCofreIdOrderByDataHoraDesc(Integer cofreId);
    @Override @EntityGraph(attributePaths = {"cofre", "transferencia"})
    Optional<MovimentacaoCofre> findById(Integer id);
    @EntityGraph(attributePaths = "cofre")
    List<MovimentacaoCofre> findAllByCofreIdInOrderById(Collection<Integer> cofreIds);
    @EntityGraph(attributePaths = "cofre")
    List<MovimentacaoCofre> findAllByOrigem(OrigemMovimentacao origem);
}
