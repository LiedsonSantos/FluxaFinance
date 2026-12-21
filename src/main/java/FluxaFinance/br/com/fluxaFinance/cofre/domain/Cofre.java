package FluxaFinance.br.com.fluxaFinance.cofre.domain;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "cofre")
public class Cofre {
    public static final BigDecimal CDI_PADRAO = new BigDecimal("102");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false, length = 80)
    private String nome;
    private String bancoReferencia;
    @Column(nullable = false, precision = 19, scale = 2)
    private BigDecimal saldoAtual;
    private Boolean atualizado;
    /** Quanto do CDI o cofre rende. Zero não rende; nulo é um cofre de antes do rendimento. */
    @Column(precision = 5, scale = 2)
    private BigDecimal percentualCdi = CDI_PADRAO;
    /** Dia da última taxa aplicada. */
    private LocalDate rendeuAte = LocalDate.now().minusDays(1);

    // Protege atualizações concorrentes de saldo contra sobrescrita silenciosa.
    @Version
    private Long versao;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "categoria_id", unique = true)
    private CategoriaPadrao categoriaPadrao;

    @OneToMany(mappedBy = "cofre", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<MovimentacaoCofre> movimentacoes = new ArrayList<>();

    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getBancoReferencia() { return bancoReferencia; }
    public void setBancoReferencia(String bancoReferencia) { this.bancoReferencia = bancoReferencia; }
    public CategoriaPadrao getCategoriaPadrao() { return categoriaPadrao; }
    public void setCategoriaPadrao(CategoriaPadrao categoriaPadrao) { this.categoriaPadrao = categoriaPadrao; }
    public Long getVersao() { return versao; }
    public void setVersao(Long versao) { this.versao = versao; }
    public Boolean getAtualizado() { return atualizado; }
    public void setAtualizado(Boolean atualizado) { this.atualizado = atualizado; }
    public BigDecimal getPercentualCdi() { return percentualCdi; }
    public void setPercentualCdi(BigDecimal percentualCdi) { this.percentualCdi = percentualCdi; }
    public LocalDate getRendeuAte() { return rendeuAte; }
    public void setRendeuAte(LocalDate rendeuAte) { this.rendeuAte = rendeuAte; }
    public BigDecimal getSaldoAtual() { return saldoAtual; }
    public void setSaldoAtual(BigDecimal saldoAtual) { this.saldoAtual = saldoAtual; }
    public List<MovimentacaoCofre> getMovimentacoes() { return movimentacoes; }
    public void setMovimentacoes(List<MovimentacaoCofre> movimentacoes) { this.movimentacoes = movimentacoes; }
}
