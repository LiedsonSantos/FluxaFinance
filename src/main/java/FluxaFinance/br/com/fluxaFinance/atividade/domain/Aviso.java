package FluxaFinance.br.com.fluxaFinance.atividade.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Uma notificação já mostrada, ou gerada pelo próprio programa, como a do relatório. */
@Entity
@Table(name = "aviso")
public class Aviso {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false)
    private LocalDateTime quando;
    @Column(nullable = false, length = 120)
    private String titulo;
    @Column(length = 250)
    private String detalhe;

    protected Aviso() { }
    public Aviso(LocalDateTime quando, String titulo, String detalhe) { this.quando = quando; this.titulo = titulo; this.detalhe = detalhe; }
    public Integer getId() { return id; }
    public LocalDateTime getQuando() { return quando; }
    public String getTitulo() { return titulo; }
    public String getDetalhe() { return detalhe; }
}
