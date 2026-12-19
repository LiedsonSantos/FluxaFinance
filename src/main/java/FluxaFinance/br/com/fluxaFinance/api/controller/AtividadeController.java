package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.atividade.domain.Acesso;
import FluxaFinance.br.com.fluxaFinance.atividade.domain.Aviso;
import FluxaFinance.br.com.fluxaFinance.atividade.service.AtividadeService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/atividade")
public class AtividadeController {
    private final AtividadeService service;
    public AtividadeController(AtividadeService service) { this.service = service; }

    public record AvisoRequest(@NotBlank @Size(max = 120) String titulo, @Size(max = 250) String detalhe) { }

    @GetMapping("/acessos") public List<Acesso> acessos() { return service.ultimosAcessos(); }
    @GetMapping("/avisos") public List<Aviso> avisos() { return service.ultimosAvisos(); }
    @PostMapping("/avisos") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void registrar(@Valid @RequestBody AvisoRequest aviso) { service.registrarAviso(aviso.titulo(), aviso.detalhe()); }
}
