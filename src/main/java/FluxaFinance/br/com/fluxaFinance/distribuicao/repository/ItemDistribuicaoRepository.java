package FluxaFinance.br.com.fluxaFinance.distribuicao.repository;

import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;

@Repository
public interface ItemDistribuicaoRepository extends JpaRepository<ItemDistribuicao, Integer> {
    List<ItemDistribuicao> findAllByDistribuicaoId(Integer distribuicaoId);
    List<ItemDistribuicao> findAllByDistribuicaoIdIn(Collection<Integer> distribuicaoIds);
}
