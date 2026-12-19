package FluxaFinance.br.com.fluxaFinance.atividade.service;

import FluxaFinance.br.com.fluxaFinance.atividade.domain.Acesso;
import FluxaFinance.br.com.fluxaFinance.atividade.domain.Aviso;
import FluxaFinance.br.com.fluxaFinance.atividade.repository.AcessoRepository;
import FluxaFinance.br.com.fluxaFinance.atividade.repository.AvisoRepository;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

/** Últimos acessos e notificações. Cada lista guarda só os mais recentes, para nunca pesar no banco. */
@Service
public class AtividadeService {
    public static final int LIMITE = 30;

    private final AcessoRepository acessos;
    private final AvisoRepository avisos;

    public AtividadeService(AcessoRepository acessos, AvisoRepository avisos) { this.acessos = acessos; this.avisos = avisos; }

    @Transactional
    public void registrarAcesso(String userAgent) {
        acessos.save(new Acesso(LocalDateTime.now(), aparelho(userAgent)));
        List<Acesso> recentes = ultimosAcessos();
        if (recentes.size() == LIMITE) acessos.deleteByIdLessThan(recentes.getLast().getId());
    }

    @Transactional
    public void registrarAviso(String titulo, String detalhe) {
        avisos.save(new Aviso(LocalDateTime.now(), titulo, detalhe));
        List<Aviso> recentes = ultimosAvisos();
        if (recentes.size() == LIMITE) avisos.deleteByIdLessThan(recentes.getLast().getId());
    }

    @Transactional(readOnly = true)
    public List<Acesso> ultimosAcessos() { return acessos.findAllByOrderByIdDesc(Limit.of(LIMITE)); }

    @Transactional(readOnly = true)
    public List<Aviso> ultimosAvisos() { return avisos.findAllByOrderByIdDesc(Limit.of(LIMITE)); }

    /** O que o navegador diz de si, resumido. Serve para reconhecer o aparelho, não para prová-lo. */
    public static String aparelho(String userAgent) {
        String ua = userAgent == null ? "" : userAgent;
        String sistema = ua.contains("iPhone") ? "iPhone" : ua.contains("iPad") ? "iPad" : ua.contains("Android") ? "Android"
                : ua.contains("Windows") ? "Windows" : ua.contains("Mac OS") ? "Mac" : ua.contains("Linux") ? "Linux" : "Aparelho desconhecido";
        String navegador = ua.contains("Edg") ? "Edge" : ua.contains("OPR/") ? "Opera" : ua.contains("SamsungBrowser") ? "Samsung Internet"
                : ua.contains("Firefox") || ua.contains("FxiOS") ? "Firefox" : ua.contains("Chrome") || ua.contains("CriOS") ? "Chrome" : ua.contains("Safari") ? "Safari" : null;
        return navegador == null ? sistema : sistema + ", " + navegador;
    }
}
