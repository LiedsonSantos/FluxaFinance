package FluxaFinance.br.com.fluxaFinance.atividade.repository;

import FluxaFinance.br.com.fluxaFinance.atividade.domain.Aviso;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AvisoRepository extends JpaRepository<Aviso, Integer> {
    List<Aviso> findAllByOrderByIdDesc(Limit limite);
    void deleteByIdLessThan(Integer id);
}
