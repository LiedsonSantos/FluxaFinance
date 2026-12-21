package FluxaFinance.br.com.fluxaFinance.cofre.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Taxa do CDI de um dia útil, em % ao dia, como o Banco Central publica (série 12). */
@Entity
@Table(name = "taxa_cdi")
public class TaxaCdi {
    @Id
    private LocalDate data;
    @Column(nullable = false, precision = 12, scale = 8)
    private BigDecimal valor;

    protected TaxaCdi() { }
    public TaxaCdi(LocalDate data, BigDecimal valor) { this.data = data; this.valor = valor; }
    public LocalDate getData() { return data; }
    public BigDecimal getValor() { return valor; }
}
