package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.TransferenciaResponse;
import FluxaFinance.br.com.fluxaFinance.cofre.service.MovimentacaoCofreService;
import jakarta.validation.constraints.Positive;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api/transferencias")
public class TransferenciaController {
    private final MovimentacaoCofreService service;
    public TransferenciaController(MovimentacaoCofreService service) { this.service = service; }
    @GetMapping public List<TransferenciaResponse> listar() {
        return service.listarTransferencias().stream().map(TransferenciaResponse::from).toList();
    }
    @GetMapping("/{id}") public TransferenciaResponse buscar(@PathVariable @Positive Integer id) {
        return TransferenciaResponse.from(service.buscarTransferencia(id));
    }
}
