package FluxaFinance.br.com.fluxaFinance.cofre.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "transferencia_cofre")
public class TransferenciaCofre {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal valor;
    private String descricao;
    @Column(nullable = false)
    private LocalDateTime dataHora;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cofre_origem_id", nullable = false)
    private Cofre cofreOrigem;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cofre_destino_id", nullable = false)
    private Cofre cofreDestino;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public BigDecimal getValor() { return valor; }
    public void setValor(BigDecimal valor) { this.valor = valor; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public LocalDateTime getDataHora() { return dataHora; }
    public void setDataHora(LocalDateTime dataHora) { this.dataHora = dataHora; }
    public Cofre getCofreOrigem() { return cofreOrigem; }
    public void setCofreOrigem(Cofre cofreOrigem) { this.cofreOrigem = cofreOrigem; }
    public Cofre getCofreDestino() { return cofreDestino; }
    public void setCofreDestino(Cofre cofreDestino) { this.cofreDestino = cofreDestino; }
}
