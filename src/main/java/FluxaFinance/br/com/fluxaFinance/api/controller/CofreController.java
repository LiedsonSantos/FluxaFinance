package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.CofreResponse;
import FluxaFinance.br.com.fluxaFinance.api.dto.PercentualCdiRequest;
import FluxaFinance.br.com.fluxaFinance.api.dto.SaldoBancoRequest;
import FluxaFinance.br.com.fluxaFinance.api.dto.TaxaCdiResponse;
import FluxaFinance.br.com.fluxaFinance.cofre.service.CofreService;
import FluxaFinance.br.com.fluxaFinance.cofre.service.RendimentoService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api/cofres")
public class CofreController {
    private final CofreService service;
    private final RendimentoService rendimento;
    public CofreController(CofreService service, RendimentoService rendimento) { this.service = service; this.rendimento = rendimento; }
    @GetMapping public List<CofreResponse> listar() { return service.listarCofres().stream().map(CofreResponse::from).toList(); }
    @GetMapping("/taxa-cdi") public TaxaCdiResponse taxaCdi() {
        return rendimento.ultimaTaxa().map(t -> new TaxaCdiResponse(t.getData(), t.getValor())).orElse(new TaxaCdiResponse(null, null));
    }
    @GetMapping("/{id}") public CofreResponse buscar(@PathVariable @Positive Integer id) { return CofreResponse.from(service.buscarCofrePorId(id)); }
    @PutMapping("/{id}/rendimento") public CofreResponse rendimento(@PathVariable @Positive Integer id, @Valid @RequestBody PercentualCdiRequest request) {
        return CofreResponse.from(rendimento.definirPercentual(id, request.percentualCdi()));
    }
    @PostMapping("/{id}/saldo-banco") public CofreResponse igualarAoBanco(@PathVariable @Positive Integer id, @Valid @RequestBody SaldoBancoRequest request) {
        return CofreResponse.from(rendimento.igualarAoBanco(id, request.saldo()));
    }
}
