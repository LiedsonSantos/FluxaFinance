package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.CofreResponse;
import FluxaFinance.br.com.fluxaFinance.cofre.service.CofreService;
import jakarta.validation.constraints.Positive;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api/cofres")
public class CofreController {
    private final CofreService service;
    public CofreController(CofreService service) { this.service = service; }
    @GetMapping public List<CofreResponse> listar() { return service.listarCofres().stream().map(CofreResponse::from).toList(); }
    @GetMapping("/{id}") public CofreResponse buscar(@PathVariable @Positive Integer id) { return CofreResponse.from(service.buscarCofrePorId(id)); }
}
