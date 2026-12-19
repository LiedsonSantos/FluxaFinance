package FluxaFinance.br.com.fluxaFinance.distribuicao.repository;

import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.VersaoDistribuicao;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VersaoDistribuicaoRepository extends JpaRepository<VersaoDistribuicao, Integer> {
    @EntityGraph(attributePaths = "itens")
    List<VersaoDistribuicao> findAllByDistribuicaoIdOrderByIdDesc(Integer distribuicaoId);
}
