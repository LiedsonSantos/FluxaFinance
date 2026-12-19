package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.ZerarRequest;
import FluxaFinance.br.com.fluxaFinance.api.dto.*;
import FluxaFinance.br.com.fluxaFinance.cofre.service.MovimentacaoCofreService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api")
public class MovimentacaoCofreController {
    private final MovimentacaoCofreService service;
    public MovimentacaoCofreController(MovimentacaoCofreService service) { this.service = service; }
    @GetMapping("/cofres/{cofreId}/movimentacoes")
    public List<MovimentacaoResponse> listar(@PathVariable @Positive Integer cofreId) {
        return service.listarMovimentacoes(cofreId).stream().map(MovimentacaoResponse::from).toList();
    }
    @PostMapping("/cofres/{cofreId}/entradas") @ResponseStatus(HttpStatus.CREATED)
    public MovimentacaoResponse entrada(@PathVariable @Positive Integer cofreId, @Valid @RequestBody MovimentacaoRequest request) {
        return MovimentacaoResponse.from(service.registrarEntrada(cofreId, request.valor(), request.descricao()));
    }
    @PostMapping("/cofres/{cofreId}/retiradas") @ResponseStatus(HttpStatus.CREATED)
    public MovimentacaoResponse retirada(@PathVariable @Positive Integer cofreId, @Valid @RequestBody MovimentacaoRequest request) {
        return MovimentacaoResponse.from(service.registrarRetirada(cofreId, request.valor(), request.descricao()));
    }
    @PostMapping("/cofres/{cofreId}/zerar") @ResponseStatus(HttpStatus.CREATED)
    public MovimentacaoResponse zerar(@PathVariable @Positive Integer cofreId, @Valid @RequestBody(required = false) ZerarRequest request) {
        return MovimentacaoResponse.from(service.zerarCofre(cofreId, request == null ? null : request.descricao()));
    }
    @PostMapping("/cofres/transferencias") @ResponseStatus(HttpStatus.CREATED)
    public TransferenciaResponse transferir(@Valid @RequestBody TransferenciaRequest request) {
        return TransferenciaResponse.from(service.transferirSaldo(request.cofreOrigemId(), request.cofreDestinoId(), request.valor(), request.descricao()));
    }
}
