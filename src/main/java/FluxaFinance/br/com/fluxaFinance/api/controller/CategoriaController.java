package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.api.dto.*;
import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.service.CategoriaService;
import FluxaFinance.br.com.fluxaFinance.cofre.service.MovimentacaoCofreService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.validation.annotation.Validated;
import java.util.List;

@RestController
@Validated
@RequestMapping("/api/categorias")
public class CategoriaController {
    private final CategoriaService service;
    private final MovimentacaoCofreService movimentacoes;
    public CategoriaController(CategoriaService service, MovimentacaoCofreService movimentacoes) {
        this.service = service;
        this.movimentacoes = movimentacoes;
    }
    private CategoriaResponse resposta(CategoriaPadrao categoria) { return respostas(List.of(categoria)).getFirst(); }
    private List<CategoriaResponse> respostas(List<CategoriaPadrao> categorias) {
        var maiores = movimentacoes.maioresSaldos(categorias.stream().map(c -> c.getCofre().getId()).toList());
        return categorias.stream().map(c -> CategoriaResponse.from(c, maiores.get(c.getCofre().getId()))).toList();
    }

    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public CategoriaResponse criar(@Valid @RequestBody CategoriaRequest request) {
        return resposta(service.criarCategoria(request.nome(), request.tipo(), request.valorPlanejado(), Boolean.TRUE.equals(request.custoFixo()),
                request.valorMeta(), request.prazoMeta(), request.valorJaAcumulado()));
    }
    @GetMapping public List<CategoriaResponse> listar() { return respostas(service.listarCategorias()); }
    @GetMapping("/{id}") public CategoriaResponse buscar(@PathVariable @Positive Integer id) { return resposta(service.buscarCategoriaPorId(id)); }
    @PutMapping("/{id}") public CategoriaResponse atualizar(@PathVariable @Positive Integer id, @Valid @RequestBody CategoriaRequest request) {
        return resposta(service.atualizarCategoria(id, request.nome(), request.tipo(), request.valorPlanejado(), request.custoFixo()));
    }
    @PutMapping("/{id}/meta") public CategoriaResponse definirMeta(@PathVariable @Positive Integer id, @Valid @RequestBody MetaRequest request) {
        return resposta(service.definirMeta(id, request.valorMeta(), request.prazoMeta()));
    }
    @DeleteMapping("/{id}") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable @Positive Integer id, @Valid @RequestBody(required = false) ExcluirCategoriaRequest request) {
        service.excluirCategoria(id, request == null ? null : request.categoriaDestinoId());
    }
}
