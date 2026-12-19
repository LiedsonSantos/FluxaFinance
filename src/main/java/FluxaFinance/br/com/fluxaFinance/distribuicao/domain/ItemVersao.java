package FluxaFinance.br.com.fluxaFinance.distribuicao.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.math.BigDecimal;

@Embeddable
public class ItemVersao {
    @Column(nullable = false)
    private Integer categoriaId;
    @Column(nullable = false, length = 80)
    private String categoriaNome;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal valorAtribuido;

    protected ItemVersao() { }

    public ItemVersao(Integer categoriaId, String categoriaNome, BigDecimal valorAtribuido) {
        this.categoriaId = categoriaId;
        this.categoriaNome = categoriaNome;
        this.valorAtribuido = valorAtribuido;
    }

    public Integer getCategoriaId() { return categoriaId; }
    public String getCategoriaNome() { return categoriaNome; }
    public BigDecimal getValorAtribuido() { return valorAtribuido; }
}
