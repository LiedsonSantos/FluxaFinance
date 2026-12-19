package FluxaFinance.br.com.fluxaFinance.categoria.service;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.HistoricoCategoria;
import FluxaFinance.br.com.fluxaFinance.categoria.repository.HistoricoCategoriaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
public class HistoricoCategoriaService {
    private final HistoricoCategoriaRepository repository;
    public HistoricoCategoriaService(HistoricoCategoriaRepository repository) { this.repository = repository; }
    @Transactional(readOnly = true)
    public List<HistoricoCategoria> listarHistorico() {
        return repository.findAllByOrderByExcluidaEmDesc();
    }
}
