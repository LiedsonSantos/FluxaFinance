package FluxaFinance.br.com.fluxaFinance.atividade.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Uma entrada na conta. Guarda só o tipo de aparelho e o navegador, nunca endereço, token ou senha. */
@Entity
@Table(name = "acesso")
public class Acesso {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false)
    private LocalDateTime quando;
    @Column(nullable = false, length = 60)
    private String aparelho;

    protected Acesso() { }
    public Acesso(LocalDateTime quando, String aparelho) { this.quando = quando; this.aparelho = aparelho; }
    public Integer getId() { return id; }
    public LocalDateTime getQuando() { return quando; }
    public String getAparelho() { return aparelho; }
}
