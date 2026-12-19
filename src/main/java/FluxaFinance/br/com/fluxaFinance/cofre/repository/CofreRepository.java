package FluxaFinance.br.com.fluxaFinance.cofre.repository;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface CofreRepository extends JpaRepository<Cofre, Integer> {
    @Override @EntityGraph(attributePaths = "categoriaPadrao")
    Optional<Cofre> findById(Integer id);
    @Override @EntityGraph(attributePaths = "categoriaPadrao")
    java.util.List<Cofre> findAll();
    @EntityGraph(attributePaths = "categoriaPadrao")
    Optional<Cofre> findByCategoriaPadraoId(Integer categoriaId);
}
