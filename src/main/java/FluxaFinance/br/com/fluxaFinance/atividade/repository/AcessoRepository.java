package FluxaFinance.br.com.fluxaFinance.atividade.repository;

import FluxaFinance.br.com.fluxaFinance.atividade.domain.Acesso;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AcessoRepository extends JpaRepository<Acesso, Integer> {
    List<Acesso> findAllByOrderByIdDesc(Limit limite);
    void deleteByIdLessThan(Integer id);
}
