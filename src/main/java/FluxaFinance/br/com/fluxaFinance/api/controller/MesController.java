package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.mes.service.Acumulado;
import FluxaFinance.br.com.fluxaFinance.mes.service.ConsolidacaoService;
import FluxaFinance.br.com.fluxaFinance.mes.service.MovimentoDoDia;
import FluxaFinance.br.com.fluxaFinance.mes.service.ResumoMes;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.util.List;

@RestController
@RequestMapping("/api/meses")
public class MesController {
    private final ConsolidacaoService service;
    public MesController(ConsolidacaoService service) { this.service = service; }

    @GetMapping public List<ResumoMes> ultimos(@RequestParam(defaultValue = "6") int quantidade) { return service.ultimosMeses(quantidade); }
    @GetMapping("/acumulado") public Acumulado acumulado() { return service.acumulado(); }
    @GetMapping("/dias") public List<MovimentoDoDia> porDia(@RequestParam(defaultValue = "12") int quantidade) { return service.movimentoPorDia(quantidade); }
    @GetMapping("/{mes}") public ResumoMes buscar(@PathVariable YearMonth mes) { return service.consolidar(mes); }
}
