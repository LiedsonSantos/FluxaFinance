package FluxaFinance.br.com.fluxaFinance.distribuicao.domain;

import jakarta.persistence.Version;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@AllArgsConstructor
@NoArgsConstructor
@Entity
@Table(name = "distribuicao")
public class Distribuicao {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false)
    private LocalDateTime distribuidoEm;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal valorDisponivel;
    private LocalDateTime atualizadaEm;
    // Distribuição cancelada continua consultável, mas sai dos totais.
    private LocalDateTime canceladaEm;
    @Version
    private Long versao;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public LocalDateTime getDistribuidoEm() { return distribuidoEm; }
    public void setDistribuidoEm(LocalDateTime distribuidoEm) { this.distribuidoEm = distribuidoEm; }
    public BigDecimal getValorDisponivel() { return valorDisponivel; }
    public void setValorDisponivel(BigDecimal valorDisponivel) { this.valorDisponivel = valorDisponivel; }
    public LocalDateTime getAtualizadaEm() { return atualizadaEm; }
    public void setAtualizadaEm(LocalDateTime atualizadaEm) { this.atualizadaEm = atualizadaEm; }
    public LocalDateTime getCanceladaEm() { return canceladaEm; }
    public void setCanceladaEm(LocalDateTime canceladaEm) { this.canceladaEm = canceladaEm; }
}
