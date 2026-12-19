package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.HistoricoCategoriaResponse;
import FluxaFinance.br.com.fluxaFinance.categoria.service.HistoricoCategoriaService;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/historico/categorias")
public class HistoricoCategoriaController {
    private final HistoricoCategoriaService service;
    public HistoricoCategoriaController(HistoricoCategoriaService service) { this.service = service; }
    @GetMapping public List<HistoricoCategoriaResponse> listar() {
        return service.listarHistorico().stream().map(HistoricoCategoriaResponse::from).toList();
    }
}
