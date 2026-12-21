package FluxaFinance.br.com.fluxaFinance.cofre.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

/** Um depósito que ainda está no cofre e o que ele rendeu, antes do IR. Guarda 10 casas: só o saldo é arredondado em centavos. */
@Entity
@Table(name = "deposito_cofre")
public class DepositoCofre {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "cofre_id", nullable = false)
    private Cofre cofre;
    @Column(nullable = false)
    private LocalDate data;
    @Column(nullable = false, precision = 29, scale = 10)
    private BigDecimal principal;
    @Column(nullable = false, precision = 29, scale = 10)
    private BigDecimal ganho = BigDecimal.ZERO;

    protected DepositoCofre() { }
    public DepositoCofre(Cofre cofre, LocalDate data, BigDecimal principal) { this.cofre = cofre; this.data = data; this.principal = principal; }

    /** A parte do ganho que sobra depois do IR, pela idade do depósito. */
    private BigDecimal parteLiquida(LocalDate dia) {
        long dias = ChronoUnit.DAYS.between(data, dia);
        return new BigDecimal(dias <= 180 ? "0.775" : dias <= 360 ? "0.80" : dias <= 720 ? "0.825" : "0.85");
    }
    public BigDecimal ganhoLiquido(LocalDate dia) { return ganho.multiply(parteLiquida(dia)); }
    public BigDecimal liquido(LocalDate dia) { return principal.add(ganhoLiquido(dia)); }

    public void render(BigDecimal taxa) { ganho = casas(ganho.add(principal.add(ganho).multiply(taxa))); }
    public void somarGanhoLiquido(BigDecimal valor, LocalDate dia) { ganho = casas(ganho.add(valor.divide(parteLiquida(dia), 15, RoundingMode.HALF_EVEN))); }
    public void reduzirGanho(BigDecimal fica) { ganho = casas(ganho.multiply(fica)); }
    public void reduzir(BigDecimal fica) { principal = casas(principal.multiply(fica)); reduzirGanho(fica); }

    private static BigDecimal casas(BigDecimal v) { return v.setScale(10, RoundingMode.HALF_EVEN); }

    public Cofre getCofre() { return cofre; }
    public LocalDate getData() { return data; }
    public void setData(LocalDate data) { this.data = data; }
}
