package FluxaFinance.br.com.fluxaFinance.relatorio.service;

import org.springframework.web.util.HtmlUtils;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.function.Function;

/** Página que o Edge imprime. Usa fundo.webp e inter.woff2, gravados ao lado dela pela ImpressoraPdf. */
public final class PaginaRelatorio {
    private static final int MESES_POR_TABELA = 3;
    private static final Locale BRASIL = Locale.of("pt", "BR");
    private static final DateTimeFormatter MES = DateTimeFormatter.ofPattern("MMMM", BRASIL);
    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    // O desfoque do vidro não sai na impressão. Por isso o cartão da capa leva a própria cópia desfocada do fundo.
    private static final String ESTILO = """
            @font-face { font-family: Inter; src: url(inter.woff2); font-weight: 100 900; }
            @page { size: A4; margin: 16mm; }
            @page capa { margin: 0; }
            * { box-sizing: border-box; -webkit-print-color-adjust: exact; }
            body { margin: 0; font: 14px Inter, sans-serif; color: #000; letter-spacing: -0.011em; }
            .capa { page: capa; position: relative; width: 210mm; height: 296mm; overflow: hidden; }
            .fundo { position: absolute; width: 210mm; height: 296mm; background: url(fundo.webp) center / cover; }
            .marca { position: absolute; left: 16mm; top: 16mm; display: flex; align-items: center; gap: 9px; font-size: 20px; font-weight: 500; letter-spacing: -0.021em; }
            .marca svg { width: 32px; height: 32px; }
            .titulo { position: absolute; right: 16mm; top: 136mm; text-align: right; }
            h1 { font-size: 52px; line-height: 1; letter-spacing: -0.045em; margin: 0 0 14px; }
            h2 { font-size: 22px; letter-spacing: -0.02em; margin: 0 0 14px; break-after: avoid; }
            .apoio, th { color: #515154; }
            .vidro { position: absolute; left: 16mm; bottom: 16mm; width: 178mm; height: 44mm; border-radius: 28px; overflow: hidden; border: 1px solid #0000001f; }
            .vidro .fundo { left: -16mm; bottom: -16mm; filter: blur(22px); }
            .numeros { position: absolute; inset: 0; padding: 0 8mm; background: #ffffffa6; display: grid; grid-template-columns: 1fr 1fr; align-items: center; }
            .numeros b { display: block; margin-top: 6px; font-size: 30px; letter-spacing: -0.035em; }
            .painel { border: 1px solid #0000001f; border-radius: 28px; padding: 24px; margin-bottom: 8mm; background: #f5f5f7; box-decoration-break: clone; }
            table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 13px; font-variant-numeric: tabular-nums; }
            th { font-weight: 500; font-size: 12px; padding-bottom: 8px; }
            td { border-top: 1px solid #0000001f; padding: 10px 0; }
            th, td { text-align: right; }
            th:first-child, td:first-child { width: 26%; text-align: left; overflow-wrap: anywhere; padding-right: 8px; }
            tr { break-inside: avoid; }
            .total { font-weight: 650; }
            .saldos th:first-child, .saldos td:first-child { width: 70%; }
            """;

    private PaginaRelatorio() { }

    public static String montar(DadosRelatorio dados, LocalDate geradoEm, List<DadosRelatorio.Saldo> saldos) {
        StringBuilder tabelas = new StringBuilder();
        if (!saldos.isEmpty()) tabelas.append(cofres(saldos));
        for (int de = 0; de < dados.meses().size(); de += MESES_POR_TABELA) {
            int ate = Math.min(de + MESES_POR_TABELA, dados.meses().size());
            tabelas.append(tabela("Entradas", dados, de, ate, DadosRelatorio.Linha::entradas, dados.entradas()));
            tabelas.append(tabela("Baixas", dados, de, ate, DadosRelatorio.Linha::baixas, dados.baixas()));
            if (dados.rendimentos().subList(de, ate).stream().anyMatch(v -> v.signum() != 0))
                tabelas.append(tabela("Rendimento", dados, de, ate, DadosRelatorio.Linha::rendimentos, dados.rendimentos()));
        }
        return """
                <!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Fluxa Finance</title><style>%s</style></head><body>
                <section class="capa"><div class="fundo"></div><div class="marca"><svg viewBox="0 0 96 96"><rect width="96" height="96" rx="22"/><g fill="#fff"><rect x="19" y="19" width="26" height="58" rx="9"/><rect x="51" y="51" width="26" height="26" rx="9"/></g><circle cx="64" cy="32" r="13" fill="#35bd76"/></svg>Fluxa Finance</div>
                <div class="titulo"><h1>%s</h1><div class="apoio">Gerado em %s</div></div>
                <div class="vidro"><div class="fundo"></div><div class="numeros"><div><span class="apoio">Entradas</span><b>%s</b></div><div><span class="apoio">Baixas</span><b>%s</b></div></div></div>
                </section>%s</body></html>
                """.formatted(ESTILO, periodo(dados.meses()), geradoEm.format(DIA), reais(dados.totalEntradas()), reais(dados.totalBaixas()), tabelas);
    }

    private static String periodo(List<YearMonth> meses) {
        YearMonth primeiro = meses.getFirst(), ultimo = meses.getLast();
        String fim = ultimo.format(MES) + " de " + ultimo.getYear();
        String texto = primeiro.equals(ultimo) ? fim
                : primeiro.format(MES) + (primeiro.getYear() == ultimo.getYear() ? "" : " de " + primeiro.getYear()) + " a<br>" + fim;
        return texto.substring(0, 1).toUpperCase(BRASIL) + texto.substring(1);
    }

    private static String cofres(List<DadosRelatorio.Saldo> saldos) {
        StringBuilder s = new StringBuilder("<section class=\"painel saldos\"><h2>Saldo dos cofres</h2><table><thead><tr><th>Cofre</th><th>Saldo</th></tr></thead><tbody>");
        for (DadosRelatorio.Saldo c : saldos)
            s.append("<tr><td>").append(HtmlUtils.htmlEscape(c.nome())).append("</td><td>").append(reais(c.valor())).append("</td></tr>");
        BigDecimal total = DadosRelatorio.somar(saldos.stream().map(DadosRelatorio.Saldo::valor).toList());
        return s.append("<tr class=\"total\"><td>Total</td><td>").append(reais(total)).append("</td></tr></tbody></table></section>").toString();
    }

    private static String tabela(String titulo, DadosRelatorio dados, int de, int ate,
                                 Function<DadosRelatorio.Linha, List<BigDecimal>> lado, List<BigDecimal> totais) {
        StringBuilder s = new StringBuilder("<section class=\"painel\"><h2>").append(titulo);
        if (dados.meses().size() > MESES_POR_TABELA) s.append(" <span class=\"apoio\">").append(dados.meses().get(de).getYear()).append("</span>");
        s.append("</h2><table><thead><tr><th>Categoria</th>");
        for (YearMonth mes : dados.meses().subList(de, ate)) s.append("<th>").append(mes.format(MES)).append("</th>");
        s.append("<th>Total</th></tr></thead><tbody>");
        for (DadosRelatorio.Linha l : dados.linhas()) {
            List<BigDecimal> valores = lado.apply(l).subList(de, ate);
            if (DadosRelatorio.somar(valores).signum() != 0) linha(s, "", HtmlUtils.htmlEscape(l.nome()), valores);
        }
        linha(s, " class=\"total\"", "Total", totais.subList(de, ate));
        return s.append("</tbody></table></section>").toString();
    }

    private static void linha(StringBuilder s, String classe, String nome, List<BigDecimal> valores) {
        s.append("<tr").append(classe).append("><td>").append(nome).append("</td>");
        for (BigDecimal v : valores) s.append("<td>").append(reais(v)).append("</td>");
        s.append("<td>").append(reais(DadosRelatorio.somar(valores))).append("</td></tr>");
    }

    private static String reais(BigDecimal valor) { return NumberFormat.getCurrencyInstance(BRASIL).format(valor); }
}
