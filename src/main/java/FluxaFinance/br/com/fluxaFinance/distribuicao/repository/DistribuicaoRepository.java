package FluxaFinance.br.com.fluxaFinance.distribuicao.repository;

import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface DistribuicaoRepository extends JpaRepository<Distribuicao, Integer> {
    List<Distribuicao> findAllByOrderByDistribuidoEmDesc();
    List<Distribuicao> findAllByDistribuidoEmGreaterThanEqualAndDistribuidoEmLessThanOrderByDistribuidoEmDesc(
            LocalDateTime inicio, LocalDateTime fim);
    List<Distribuicao> findAllByCanceladaEmIsNull();
}
