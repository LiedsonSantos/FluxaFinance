package FluxaFinance.br.com.fluxaFinance.usuario.domain;

import jakarta.persistence.*;
import org.hibernate.validator.constraints.br.CPF;

@Entity
@Table(name = "usuario", uniqueConstraints = @UniqueConstraint(name = "uk_usuario_email", columnNames = "email"))
public class Usuario {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Integer id;
    @Column(nullable = false, length = 100)
    private String nome;
    @Column(nullable = false, length = 150)
    private String email;
    @Column(name = "senha_hash", nullable = false, length = 100)
    private String senha;
    @CPF
    @Column(length = 14)
    private String cpf;
    @Column(name = "account_key", nullable = false, unique = true, length = 20)
    private String accountKey = "OWNER";
    public Integer getId() { return id; }
    public void setId(Integer id) { this.id = id; }
    public String getNome() { return nome; }
    public void setNome(String nome) { this.nome = nome; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getAccountKey() { return accountKey; }
    public void setAccountKey(String accountKey) { this.accountKey = accountKey; }
    public String getCpf() { return cpf; }
    public void setCpf(String cpf) { this.cpf = cpf; }
    public String getSenha() { return senha; }
    public void setSenha(String senha) { this.senha = senha; }
}
