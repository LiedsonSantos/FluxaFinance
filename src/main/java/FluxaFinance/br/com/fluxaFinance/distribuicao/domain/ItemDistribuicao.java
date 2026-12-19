package FluxaFinance.br.com.fluxaFinance.distribuicao.domain;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "item_distribuicao")
public class ItemDistribuicao {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;

    // Identificação histórica: não é uma FK, então a exclusão da categoria não apaga o histórico.
    @Column(nullable = false)
    private Integer categoriaId;
    @Column(nullable = false, length = 80)
    private String categoriaNome;
    // Tipo no momento da distribuição: mudar a categoria depois não reescreve o passado.
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoCategoria categoriaTipo;
    // ID do Cofre preservado para permitir navegar pelas movimentações após excluir a categoria.
    @Column(nullable = false)
    private Integer cofreIdHistorico;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "distribuicao_id", nullable = false)
    private Distribuicao distribuicao;

    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal valorAtribuido;

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public Integer getCategoriaId() { return categoriaId; }
    public void setCategoriaId(Integer categoriaId) { this.categoriaId = categoriaId; }
    public String getCategoriaNome() { return categoriaNome; }
    public void setCategoriaNome(String categoriaNome) { this.categoriaNome = categoriaNome; }
    public TipoCategoria getCategoriaTipo() { return categoriaTipo; }
    public void setCategoriaTipo(TipoCategoria categoriaTipo) { this.categoriaTipo = categoriaTipo; }
    public Integer getCofreIdHistorico() { return cofreIdHistorico; }
    public void setCofreIdHistorico(Integer cofreIdHistorico) { this.cofreIdHistorico = cofreIdHistorico; }
    public Distribuicao getDistribuicao() { return distribuicao; }
    public void setDistribuicao(Distribuicao distribuicao) { this.distribuicao = distribuicao; }
    public BigDecimal getValorAtribuido() { return valorAtribuido; }
    public void setValorAtribuido(BigDecimal valorAtribuido) { this.valorAtribuido = valorAtribuido; }
}
