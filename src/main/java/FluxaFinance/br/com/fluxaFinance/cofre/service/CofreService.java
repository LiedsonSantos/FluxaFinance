package FluxaFinance.br.com.fluxaFinance.cofre.service;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.exceptions.ResourceNotFoundException;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.util.List;

@Service
public class CofreService {
    private final CofreRepository cofreRepository;

    public CofreService(CofreRepository cofreRepository) { this.cofreRepository = cofreRepository; }

    @Transactional(readOnly = true)
    public Cofre buscarCofrePorId(Integer id) {
        if (id == null || id <= 0) throw new BusinessRuleException("Informe um ID de Cofre válido.");
        return cofreRepository.findById(id).orElseThrow(() ->
                new ResourceNotFoundException("Cofre não encontrado. ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Cofre> listarCofres() { return cofreRepository.findAll(); }

    @Transactional(readOnly = true)
    public BigDecimal consultarSaldo(Integer id) { return buscarCofrePorId(id).getSaldoAtual(); }

    // Marca que o usuário atualizou manualmente a referência externa; não integra com banco.
    @Transactional
    public Cofre atualizarConfirmacaoExterna(Integer id, Boolean atualizado) {
        Cofre cofre = buscarCofrePorId(id);
        cofre.setAtualizado(Boolean.TRUE.equals(atualizado));
        return cofreRepository.save(cofre);
    }
}
