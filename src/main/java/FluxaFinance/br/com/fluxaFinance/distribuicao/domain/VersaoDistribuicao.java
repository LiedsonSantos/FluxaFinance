package FluxaFinance.br.com.fluxaFinance.distribuicao.domain;

import FluxaFinance.br.com.fluxaFinance.distribuicao.enums.MotivoVersao;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Fotografia de uma distribuição antes de ser editada ou cancelada (auditoria da RF-23A). */
@Entity
@Table(name = "versao_distribuicao")
public class VersaoDistribuicao {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false)
    private Integer distribuicaoId;
    @Column(nullable = false)
    private LocalDateTime substituidaEm;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MotivoVersao motivo;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal valorDisponivel;
    @ElementCollection
    @CollectionTable(name = "versao_distribuicao_item", joinColumns = @JoinColumn(name = "versao_id"))
    private List<ItemVersao> itens = new ArrayList<>();

    protected VersaoDistribuicao() { }

    public VersaoDistribuicao(Distribuicao distribuicao, List<ItemDistribuicao> itens, MotivoVersao motivo) {
        this.distribuicaoId = distribuicao.getId();
        this.valorDisponivel = distribuicao.getValorDisponivel();
        this.substituidaEm = LocalDateTime.now();
        this.motivo = motivo;
        itens.forEach(i -> this.itens.add(new ItemVersao(i.getCategoriaId(), i.getCategoriaNome(), i.getValorAtribuido())));
    }

    public Integer getId() { return id; }
    public Integer getDistribuicaoId() { return distribuicaoId; }
    public LocalDateTime getSubstituidaEm() { return substituidaEm; }
    public MotivoVersao getMotivo() { return motivo; }
    public BigDecimal getValorDisponivel() { return valorDisponivel; }
    public List<ItemVersao> getItens() { return itens; }
}
