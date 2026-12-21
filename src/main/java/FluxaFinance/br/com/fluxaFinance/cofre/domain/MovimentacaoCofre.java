package FluxaFinance.br.com.fluxaFinance.cofre.domain;

import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.TipoMovimentacao;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "movimentacao_cofre")
public class MovimentacaoCofre {
    /** A entrada criada com a categoria, para o dinheiro que já existia antes dela. */
    public static final String SALDO_ANTERIOR = "Valor já acumulado antes do Fluxa";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal valor;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TipoMovimentacao tipo;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private OrigemMovimentacao origem = OrigemMovimentacao.MANUAL;
    private Integer distribuicaoId;
    private String descricao;
    @Column(nullable = false)
    private LocalDateTime dataHora;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "transferencia_id")
    private TransferenciaCofre transferencia;

    // Cada movimentação pertence a um cofre; um cofre possui várias movimentações.
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cofre_id", nullable = false)
    private Cofre cofre;

    /** Dinheiro guardado direto no cofre: conta como destinado à categoria naquele mês. O saldo anterior não conta. */
    public boolean isGuardadoNoMes() {
        return origem == OrigemMovimentacao.MANUAL && tipo == TipoMovimentacao.ENTRADA && !SALDO_ANTERIOR.equals(descricao);
    }

    /** Positivo quando entra no cofre, negativo quando sai. */
    public BigDecimal getValorComSinal() { return tipo == TipoMovimentacao.ENTRADA ? valor : valor.negate(); }

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public BigDecimal getValor() { return valor; }
    public void setValor(BigDecimal valor) { this.valor = valor; }
    public TipoMovimentacao getTipo() { return tipo; }
    public void setTipo(TipoMovimentacao tipo) { this.tipo = tipo; }
    public OrigemMovimentacao getOrigem() { return origem; }
    public void setOrigem(OrigemMovimentacao origem) { this.origem = origem; }
    public Integer getDistribuicaoId() { return distribuicaoId; }
    public void setDistribuicaoId(Integer distribuicaoId) { this.distribuicaoId = distribuicaoId; }
    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }
    public LocalDateTime getDataHora() { return dataHora; }
    public void setDataHora(LocalDateTime dataHora) { this.dataHora = dataHora; }
    public TransferenciaCofre getTransferencia() { return transferencia; }
    public void setTransferencia(TransferenciaCofre transferencia) { this.transferencia = transferencia; }
    public Cofre getCofre() { return cofre; }
    public void setCofre(Cofre cofre) { this.cofre = cofre; }
}
