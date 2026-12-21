package FluxaFinance.br.com.fluxaFinance.categoria.service;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.stream.Collectors;

/** Um banco criado antes do Saldo livre ou do rendimento só aceita os valores antigos, e o ddl-auto não muda colunas que já existem. Rodar de novo não altera nada. */
@Component
public class AjusteTiposNoBanco implements ApplicationRunner {
    /** Cada coluna, os valores que ela aceita e o último que foi incluído. */
    private record Coluna(String tabela, String nome, Enum<?>[] valores, Enum<?> novo) { }
    private static final Coluna[] COLUNAS = {
            new Coluna("categoria_padrao", "tipo", TipoCategoria.values(), TipoCategoria.SALDO_LIVRE),
            new Coluna("item_distribuicao", "categoria_tipo", TipoCategoria.values(), TipoCategoria.SALDO_LIVRE),
            new Coluna("movimentacao_cofre", "origem", OrigemMovimentacao.values(), OrigemMovimentacao.RENDIMENTO)};
    private final JdbcTemplate jdbc;

    public AjusteTiposNoBanco(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    @Override
    public void run(ApplicationArguments args) {
        String banco = jdbc.execute((ConnectionCallback<String>) c -> c.getMetaData().getDatabaseProductName());
        for (Coluna c : COLUNAS) {
            // Em ordem alfabética, como o Hibernate cria.
            String valores = Arrays.stream(c.valores()).map(Enum::name).sorted().collect(Collectors.joining("','", "'", "'"));
            if ("H2".equals(banco)) {
                Integer aceita = jdbc.queryForObject("""
                        select count(*) from information_schema.columns c join information_schema.enum_values e
                          on e.object_schema = c.table_schema and e.object_name = c.table_name and e.enum_identifier = c.dtd_identifier
                        where c.table_schema = current_schema and lower(c.table_name) = ? and lower(c.column_name) = ? and e.value_name = ?""",
                        Integer.class, c.tabela(), c.nome(), c.novo().name());
                if (aceita != null && aceita == 0)
                    jdbc.execute("alter table " + c.tabela() + " alter column " + c.nome() + " set data type enum(" + valores + ")");
            } else if ("PostgreSQL".equals(banco)) {
                String regra = c.tabela() + "_" + c.nome() + "_check";
                jdbc.execute("alter table " + c.tabela() + " drop constraint if exists " + regra + ", add constraint " + regra
                        + " check (" + c.nome() + " in (" + valores + "))");
            }
        }
    }
}
