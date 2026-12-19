package FluxaFinance.br.com.fluxaFinance.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import javax.crypto.SecretKey;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {
    private static final long EXPIRATION_SECONDS = 1800;
    private final SecretKey signingKey;

    public JwtService(@Value("${fluxa.security.jwt-secret:}") String secret) {
        if (secret == null || secret.isBlank())
            throw new IllegalStateException("A variável FLUXA_JWT_SECRET precisa ser configurada.");
        byte[] keyBytes = Decoders.BASE64.decode(secret);
        if (keyBytes.length < 32)
            throw new IllegalStateException("FLUXA_JWT_SECRET deve conter pelo menos 256 bits em Base64.");
        this.signingKey = Keys.hmacShaKeyFor(keyBytes);
    }

    public String gerarToken(String email) {
        Instant agora = Instant.now();
        return Jwts.builder().subject(email).issuedAt(Date.from(agora))
                .expiration(Date.from(agora.plusSeconds(EXPIRATION_SECONDS)))
                .signWith(signingKey).compact();
    }

    public String extrairEmail(String token) {
        Claims claims = Jwts.parser().verifyWith(signingKey).build()
                .parseSignedClaims(token).getPayload();
        return claims.getSubject();
    }

    public long getExpiracaoSegundos() { return EXPIRATION_SECONDS; }
}
