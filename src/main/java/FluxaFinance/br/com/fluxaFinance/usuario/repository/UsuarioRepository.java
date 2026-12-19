package FluxaFinance.br.com.fluxaFinance.usuario.repository;

import FluxaFinance.br.com.fluxaFinance.usuario.domain.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Integer> {
    Optional<Usuario> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
}
