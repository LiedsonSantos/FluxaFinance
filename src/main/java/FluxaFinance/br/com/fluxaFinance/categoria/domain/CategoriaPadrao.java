package FluxaFinance.br.com.fluxaFinance.categoria.domain;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import java.time.LocalDate;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import jakarta.persistence.*;
import org.hibernate.annotations.ColumnDefault;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "categoria_padrao")
public class CategoriaPadrao {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false, length = 80)
    private String nome;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoCategoria tipo = TipoCategoria.DESPESA;
    // Quanto o usuário pretende destinar por mês (planejado x realizado, RF-12 e RF-14).
    @Column(precision = 19, scale = 2)
    private BigDecimal valorPlanejado;
    // Conta de valor certo todo mês: entra sozinha em cada nova distribuição até completar o valor planejado.
    @Column(nullable = false)
    @ColumnDefault("false")
    private boolean custoFixo;
    private LocalDate prazoMeta;
    @Column(precision = 19, scale = 2)
    private BigDecimal valorMeta;
    private LocalDateTime metaAtingidaEm;
    private LocalDateTime metaConcluidaEm;

    @Version
    private Long versao;

    @OneToOne(mappedBy = "categoriaPadrao", fetch = FetchType.LAZY)
    private Cofre cofre;

    public Long getVersao() { return versao; }
    public void setVersao(Long versao) { this.versao = versao; }
    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public TipoCategoria getTipo() { return tipo; }
    public void setTipo(TipoCategoria tipo) { this.tipo = tipo; }
    public BigDecimal getValorPlanejado() { return valorPlanejado; }
    public void setValorPlanejado(BigDecimal valorPlanejado) { this.valorPlanejado = valorPlanejado; }
    public boolean isCustoFixo() { return custoFixo; }
    public void setCustoFixo(boolean custoFixo) { this.custoFixo = custoFixo; }
    public LocalDate getPrazoMeta() { return prazoMeta; }
    public void setPrazoMeta(LocalDate prazoMeta) { this.prazoMeta = prazoMeta; }
    public BigDecimal getValorMeta() { return valorMeta; }
    public void setValorMeta(BigDecimal valorMeta) { this.valorMeta = valorMeta; }
    public LocalDateTime getMetaAtingidaEm() { return metaAtingidaEm; }
    public void setMetaAtingidaEm(LocalDateTime metaAtingidaEm) { this.metaAtingidaEm = metaAtingidaEm; }
    public LocalDateTime getMetaConcluidaEm() { return metaConcluidaEm; }
    public void setMetaConcluidaEm(LocalDateTime metaConcluidaEm) { this.metaConcluidaEm = metaConcluidaEm; }
    public Cofre getCofre() { return cofre; }
    public void setCofre(Cofre cofre) { this.cofre = cofre; }
}
