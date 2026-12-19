package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.VersaoDistribuicaoResponse;
import java.time.YearMonth;
import FluxaFinance.br.com.fluxaFinance.api.dto.*;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.service.DistribuicaoService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api/distribuicoes")
public class DistribuicaoController {
    private final DistribuicaoService service;
    public DistribuicaoController(DistribuicaoService service) { this.service = service; }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public DistribuicaoResponse confirmar(@Valid @RequestBody DistribuicaoRequest request) {
        Distribuicao distribuicao = new Distribuicao();
        distribuicao.setValorDisponivel(request.valorDisponivel());
        return resposta(service.confirmarDistribuicao(distribuicao, itens(request)));
    }
    @PutMapping("/{id}") public DistribuicaoResponse editar(@PathVariable @Positive Integer id, @Valid @RequestBody DistribuicaoRequest request) {
        return resposta(service.editarDistribuicao(id, request.valorDisponivel(), itens(request)));
    }
    @PostMapping("/{id}/cancelar") public DistribuicaoResponse cancelar(@PathVariable @Positive Integer id) {
        return resposta(service.cancelarDistribuicao(id));
    }
    @GetMapping("/{id}/versoes") public List<VersaoDistribuicaoResponse> versoes(@PathVariable @Positive Integer id) {
        return service.listarVersoes(id).stream().map(VersaoDistribuicaoResponse::from).toList();
    }
    private List<ItemDistribuicao> itens(DistribuicaoRequest request) {
        return request.itens().stream().map(dto -> {
            ItemDistribuicao item = new ItemDistribuicao();
            item.setCategoriaId(dto.categoriaId()); item.setValorAtribuido(dto.valorAtribuido()); return item;
        }).toList();
    }
    @GetMapping public List<DistribuicaoResponse> listar(@RequestParam(required = false) YearMonth mes) {
        return (mes == null ? service.listarDistribuicoes() : service.listarDistribuicoesDoMes(mes)).stream().map(this::resposta).toList();
    }
    @GetMapping("/{id}") public DistribuicaoResponse buscar(@PathVariable @Positive Integer id) {
        return resposta(service.buscarDistribuicaoPorId(id));
    }
    private DistribuicaoResponse resposta(Distribuicao d) {
        var itens = service.listarItensDaDistribuicao(d.getId()).stream().map(ItemDistribuicaoResponse::from).toList();
        return DistribuicaoResponse.from(d, itens);
    }
}
