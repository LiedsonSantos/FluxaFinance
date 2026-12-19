package FluxaFinance.br.com.fluxaFinance.api.controller;

import org.springframework.web.bind.annotation.GetMapping;
import FluxaFinance.br.com.fluxaFinance.api.dto.RegistroUsuarioRequest;
import FluxaFinance.br.com.fluxaFinance.api.dto.UsuarioResponse;
import FluxaFinance.br.com.fluxaFinance.usuario.service.UsuarioService;
import FluxaFinance.br.com.fluxaFinance.api.dto.LoginRequest;
import FluxaFinance.br.com.fluxaFinance.api.dto.TokenResponse;
import FluxaFinance.br.com.fluxaFinance.security.JwtService;
import FluxaFinance.br.com.fluxaFinance.atividade.service.AtividadeService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.authentication.BadCredentialsException;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private static final Logger log = LoggerFactory.getLogger(AuthController.class);
    private final UsuarioService usuarioService;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final AtividadeService atividade;
    private final boolean teste;
    public AuthController(UsuarioService usuarioService, AuthenticationManager authenticationManager, JwtService jwtService, AtividadeService atividade,
                          @Value("${spring.datasource.url}") String banco) {
        this.usuarioService = usuarioService; this.authenticationManager = authenticationManager; this.jwtService = jwtService; this.atividade = atividade;
        this.teste = banco.startsWith("jdbc:h2:mem:");
    }

    public record StatusResponse(boolean contaCriada, boolean teste) { }

    // Diz à tela de entrada se deve mostrar o primeiro acesso ou o login. Não revela dados da conta.
    // `teste` vem do próprio banco em uso: só é verdadeiro quando nada do que se faz é guardado.
    @GetMapping("/status")
    public StatusResponse status() { return new StatusResponse(usuarioService.contaCriada(), teste); }

    @PostMapping("/registrar")
    @ResponseStatus(HttpStatus.CREATED)
    public UsuarioResponse registrar(@RequestHeader("X-Setup-Key") String setupKey,
                                     @Valid @RequestBody RegistroUsuarioRequest request) {
        var usuario = usuarioService.registrarPrimeiroUsuario(request.nome(), request.email(), request.senha(), setupKey);
        return new UsuarioResponse(usuario.getId(), usuario.getNome(), usuario.getEmail());
    }

    @PostMapping("/login")
    public TokenResponse login(@Valid @RequestBody LoginRequest request, @RequestHeader(value = "User-Agent", required = false) String navegador) {
        if (request.senha().getBytes(StandardCharsets.UTF_8).length > 72)
            throw new BadCredentialsException("Credenciais inválidas.");
        var authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.email().trim().toLowerCase(Locale.ROOT), request.senha()));
        // O registro do acesso é um extra: se falhar, a entrada na conta continua valendo.
        try {
            atividade.registrarAcesso(navegador);
        } catch (RuntimeException e) {
            log.warn("O acesso não foi registrado. Causa: {}", e.toString());
        }
        return new TokenResponse(jwtService.gerarToken(authentication.getName()), "Bearer", jwtService.getExpiracaoSegundos());
    }
}
