package FluxaFinance.br.com.fluxaFinance.categoria.repository;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CategoriaPadraoRepository extends JpaRepository<CategoriaPadrao, Integer> {
    @Override @EntityGraph(attributePaths = "cofre")
    Optional<CategoriaPadrao> findById(Integer id);
    @Override @EntityGraph(attributePaths = "cofre")
    List<CategoriaPadrao> findAll();
    @EntityGraph(attributePaths = "cofre")
    Optional<CategoriaPadrao> findFirstByTipoOrderById(TipoCategoria tipo);
}
