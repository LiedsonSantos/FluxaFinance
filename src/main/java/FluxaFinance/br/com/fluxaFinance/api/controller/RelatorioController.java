package FluxaFinance.br.com.fluxaFinance.api.controller;

import FluxaFinance.br.com.fluxaFinance.relatorio.service.RelatorioGeral;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/relatorios")
public class RelatorioController {
    private final RelatorioGeral geral;
    public RelatorioController(RelatorioGeral geral) { this.geral = geral; }

    @GetMapping("/geral")
    public ResponseEntity<byte[]> geral() throws InterruptedException {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).cacheControl(CacheControl.noStore()).body(geral.gerar());
    }
}
