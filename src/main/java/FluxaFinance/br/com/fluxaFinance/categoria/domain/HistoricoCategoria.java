package FluxaFinance.br.com.fluxaFinance.categoria.domain;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.MotivoExclusaoCategoria;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "historico_categoria")
public class HistoricoCategoria {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false)
    private Integer categoriaIdOriginal;
    @Column(nullable = false, length = 80)
    private String nome;
    @Column(precision = 19, scale = 2)
    private BigDecimal valorMeta;
    private LocalDateTime metaAtingidaEm;
    private LocalDateTime metaConcluidaEm;
    @Column(nullable = false)
    private LocalDateTime excluidaEm;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private MotivoExclusaoCategoria motivoExclusao;
    // Referência ao Cofre preservado; não depende da categoria atual.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cofre_id", nullable = false)
    private Cofre cofre;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getCategoriaIdOriginal() { return categoriaIdOriginal; }
    public void setCategoriaIdOriginal(Integer categoriaIdOriginal) { this.categoriaIdOriginal = categoriaIdOriginal; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public BigDecimal getValorMeta() { return valorMeta; }
    public void setValorMeta(BigDecimal valorMeta) { this.valorMeta = valorMeta; }
    public LocalDateTime getMetaAtingidaEm() { return metaAtingidaEm; }
    public void setMetaAtingidaEm(LocalDateTime metaAtingidaEm) { this.metaAtingidaEm = metaAtingidaEm; }
    public LocalDateTime getMetaConcluidaEm() { return metaConcluidaEm; }
    public void setMetaConcluidaEm(LocalDateTime metaConcluidaEm) { this.metaConcluidaEm = metaConcluidaEm; }
    public LocalDateTime getExcluidaEm() { return excluidaEm; }
    public void setExcluidaEm(LocalDateTime excluidaEm) { this.excluidaEm = excluidaEm; }
    public MotivoExclusaoCategoria getMotivoExclusao() { return motivoExclusao; }
    public void setMotivoExclusao(MotivoExclusaoCategoria motivoExclusao) { this.motivoExclusao = motivoExclusao; }
    public Cofre getCofre() { return cofre; }
    public void setCofre(Cofre cofre) { this.cofre = cofre; }
}
