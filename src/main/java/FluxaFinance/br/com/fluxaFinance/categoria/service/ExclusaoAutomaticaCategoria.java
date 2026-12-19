package FluxaFinance.br.com.fluxaFinance.categoria.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class ExclusaoAutomaticaCategoria {
    private final CategoriaService categoriaService;

    public ExclusaoAutomaticaCategoria(CategoriaService categoriaService) {
        this.categoriaService = categoriaService;
    }

    // Verifica diariamente às 03h se existem categorias aptas à exclusão definitiva.
    @Scheduled(cron = "0 0 3 * * *")
    public void executarExclusaoAutomatica() {
        categoriaService.excluirCategoriasConcluidasVencidas();
    }
}
