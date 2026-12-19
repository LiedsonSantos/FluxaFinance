package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.PropostaRequest;
import FluxaFinance.br.com.fluxaFinance.planejamento.service.PlanejamentoService;
import FluxaFinance.br.com.fluxaFinance.planejamento.service.Projecao;
import FluxaFinance.br.com.fluxaFinance.planejamento.service.Proposta;
import FluxaFinance.br.com.fluxaFinance.planejamento.service.Recomendacao;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/planejamento")
public class PlanejamentoController {
    private final PlanejamentoService service;
    public PlanejamentoController(PlanejamentoService service) { this.service = service; }

    @PostMapping("/proposta") public Proposta propor(@Valid @RequestBody PropostaRequest request) { return service.propor(request.valorDisponivel()); }
    @GetMapping("/recomendacoes") public List<Recomendacao> recomendar() { return service.recomendar(); }
    @GetMapping("/projecoes/{categoriaId}")
    public Projecao projetar(@PathVariable Integer categoriaId, @RequestParam(required = false) BigDecimal contribuicao,
                             @RequestParam(defaultValue = "12") int meses) {
        return service.projetar(categoriaId, contribuicao, meses);
    }
}
