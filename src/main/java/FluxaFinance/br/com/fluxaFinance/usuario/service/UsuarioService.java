package FluxaFinance.br.com.fluxaFinance.usuario.service;

import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.usuario.domain.Usuario;
import FluxaFinance.br.com.fluxaFinance.usuario.repository.UsuarioRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UsuarioService {
    private final UsuarioRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final String bootstrapKey;
    public UsuarioService(UsuarioRepository repository, PasswordEncoder passwordEncoder,
                          @Value("${fluxa.security.bootstrap-key:}") String bootstrapKey) {
        this.repository = repository; this.passwordEncoder = passwordEncoder; this.bootstrapKey = bootstrapKey;
    }
    @Transactional(readOnly = true)
    public boolean contaCriada() { return repository.count() > 0; }

    @Transactional
    public Usuario registrarPrimeiroUsuario(String nome, String email, String senha, String setupKey) {
        if (bootstrapKey == null || bootstrapKey.isBlank() || setupKey == null
                || !MessageDigest.isEqual(bootstrapKey.getBytes(StandardCharsets.UTF_8), setupKey.getBytes(StandardCharsets.UTF_8)))
            throw new BusinessRuleException("Cadastro inicial não autorizado.");
        if (nome == null || nome.isBlank() || nome.trim().length() > 100)
            throw new BusinessRuleException("Informe um nome válido com até 100 caracteres.");
        if (email == null || email.isBlank() || email.trim().length() > 150)
            throw new BusinessRuleException("Informe um email válido.");
        if (senha == null || senha.length() < 12 || senha.length() > 72
                || senha.getBytes(StandardCharsets.UTF_8).length > 72)
            throw new BusinessRuleException("A senha deve ter no mínimo 12 caracteres e no máximo 72 bytes em UTF-8.");
        if (repository.count() > 0) throw new BusinessRuleException("O cadastro inicial já foi realizado.");
        String emailNormalizado = email.trim().toLowerCase(Locale.ROOT);
        if (repository.existsByEmailIgnoreCase(emailNormalizado)) throw new BusinessRuleException("Não foi possível concluir o cadastro.");
        Usuario usuario = new Usuario();
        usuario.setNome(nome.trim()); usuario.setEmail(emailNormalizado);
        usuario.setSenha(passwordEncoder.encode(senha));
        return repository.save(usuario);
    }
}
