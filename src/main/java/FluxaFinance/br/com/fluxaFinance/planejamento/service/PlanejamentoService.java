package FluxaFinance.br.com.fluxaFinance.planejamento.service;

import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import FluxaFinance.br.com.fluxaFinance.categoria.service.CategoriaService;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.mes.service.ConsolidacaoService;
import FluxaFinance.br.com.fluxaFinance.mes.service.ResumoMes;
import FluxaFinance.br.com.fluxaFinance.planejamento.service.Recomendacao.Dado;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/** Regras determinísticas e explicadas; sem IA, rendimento ou produto financeiro (RF-28 e RF-30). */
@Service
public class PlanejamentoService {
    private static final Locale BRASIL = Locale.of("pt", "BR");
    private static final DateTimeFormatter MES = DateTimeFormatter.ofPattern("MMMM 'de' yyyy", BRASIL);
    private static final BigDecimal LIMITE_CONCENTRACAO = new BigDecimal("40");
    private static final BigDecimal LIMITE_CRESCIMENTO = new BigDecimal("20");
    private static final int MESES_DA_MEDIA = 3;
    private static final int MAXIMO_MESES_META = 1200;

    private final CategoriaService categoriaService;
    private final ConsolidacaoService consolidacaoService;

    public PlanejamentoService(CategoriaService categoriaService, ConsolidacaoService consolidacaoService) {
        this.categoriaService = categoriaService;
        this.consolidacaoService = consolidacaoService;
    }

    @Transactional(readOnly = true)
    public Proposta propor(BigDecimal valorDisponivel) {
        if (valorDisponivel == null || valorDisponivel.signum() <= 0 || valorDisponivel.stripTrailingZeros().scale() > 2)
            throw new BusinessRuleException("Informe um valor maior que zero, com no máximo duas casas decimais.");
        List<ResumoMes> meses = consolidacaoService.ultimosMeses(MESES_DA_MEDIA + 1);
        List<CategoriaPadrao> categorias = porPrioridade();

        BigDecimal restante = valorDisponivel;
        List<Proposta.ItemProposta> itens = new ArrayList<>();
        for (CategoriaPadrao categoria : categorias) {
            Necessidade necessidade = calcularNecessidade(categoria, meses);
            BigDecimal sugerido = necessidade.valor.min(restante);
            String justificativa = necessidade.motivo;
            if (sugerido.compareTo(necessidade.valor) < 0)
                justificativa += " Não coube: " + reais(necessidade.valor.subtract(sugerido)) + ".";
            restante = restante.subtract(sugerido);
            itens.add(new Proposta.ItemProposta(categoria.getId(), categoria.getNome(), categoria.getTipo(), sugerido,
                    ConsolidacaoService.percentual(sugerido, valorDisponivel), justificativa));
        }
        return new Proposta(valorDisponivel, valorDisponivel.subtract(restante), restante, itens, List.of(
                "Custos fixos vêm primeiro, depois as outras despesas, os objetivos (prazo mais próximo antes) e, por fim, reservas.",
                "Cada categoria usa o valor planejado por mês; sem ele, o necessário para cumprir o prazo da meta ou a média dos últimos 3 meses com registro.",
                "O que você já destinou neste mês é descontado.",
                "Nada é gravado até você confirmar a distribuição."));
    }

    /** Quem recebe primeiro: custos fixos, outras despesas, objetivos (prazo mais próximo antes) e reservas. */
    private List<CategoriaPadrao> porPrioridade() {
        return categoriaService.listarCategorias().stream()
                .filter(c -> c.getMetaConcluidaEm() == null && c.getTipo() != TipoCategoria.SALDO_LIVRE)
                .sorted(Comparator.comparing((CategoriaPadrao c) -> !c.isCustoFixo())
                        .thenComparingInt(c -> prioridade(c.getTipo()))
                        .thenComparing(c -> c.getPrazoMeta() == null ? LocalDate.MAX : c.getPrazoMeta())
                        .thenComparing(CategoriaPadrao::getId))
                .toList();
    }

    /** O que entrou no Saldo livre neste mês e ainda está lá: é o que dá para redividir editando a distribuição. */
    private BigDecimal livreNoMes(ResumoMes atual) {
        return categoriaService.buscarSaldoLivre()
                .map(c -> destinadoEm(atual, c).min(c.getCofre().getSaldoAtual())).orElse(BigDecimal.ZERO);
    }

    private record Necessidade(BigDecimal valor, String motivo) { }

    private Necessidade calcularNecessidade(CategoriaPadrao categoria, List<ResumoMes> meses) {
        BigDecimal jaDestinado = destinadoEm(meses.getLast(), categoria);
        BigDecimal alvoMensal;
        String motivo;
        if (temPlanejado(categoria)) {
            alvoMensal = categoria.getValorPlanejado();
            motivo = (categoria.isCustoFixo() ? "Custo fixo: " : "Plano: ") + reais(alvoMensal) + " por mês.";
        } else if (categoria.getValorMeta() != null && categoria.getPrazoMeta() != null && mesesAte(categoria.getPrazoMeta()) > 0) {
            alvoMensal = necessarioPorMes(categoria, jaDestinado);
            motivo = "Meta de " + reais(categoria.getValorMeta()) + " até " + nomeDoMes(categoria.getPrazoMeta()) + ": " + reais(alvoMensal) + " por mês.";
        } else {
            alvoMensal = media(categoria, meses);
            if (alvoMensal.signum() == 0)
                return new Necessidade(BigDecimal.ZERO, "");
            motivo = "Média recente: " + reais(alvoMensal) + " por mês.";
        }
        BigDecimal valor = alvoMensal.subtract(jaDestinado).max(BigDecimal.ZERO);
        if (jaDestinado.signum() > 0) motivo += " Já destinado: " + reais(jaDestinado) + ".";
        if (categoria.getValorMeta() != null) {
            BigDecimal falta = faltaParaMeta(categoria);
            if (falta.signum() == 0)
                return new Necessidade(BigDecimal.ZERO, "A meta de " + reais(categoria.getValorMeta()) + " já foi alcançada.");
            if (valor.compareTo(falta) > 0) {
                valor = falta;
                motivo += " Falta só " + reais(falta) + " para a meta.";
            }
        }
        return new Necessidade(valor, motivo);
    }

    /** Da mais urgente para a menos: o que falta pagar, as metas, o que passou do plano, o dinheiro parado e o peso no mês. */
    @Transactional(readOnly = true)
    public List<Recomendacao> recomendar() {
        List<ResumoMes> meses = consolidacaoService.ultimosMeses(MESES_DA_MEDIA + 1);
        ResumoMes atual = meses.getLast();
        List<CategoriaPadrao> categorias = porPrioridade();
        List<Recomendacao> lista = new ArrayList<>(), pesadas = new ArrayList<>();
        avaliarCustosFixos(categorias, meses, lista);
        for (CategoriaPadrao c : categorias) avaliarMeta(c, meses, lista);
        for (CategoriaPadrao c : categorias)
            if (c.getTipo() == TipoCategoria.DESPESA && !avaliarExcesso(c, meses, lista)) avaliarPeso(c, atual, pesadas);
        avaliarValorLivre(categorias, meses, lista);
        lista.addAll(pesadas);
        return lista;
    }

    private void avaliarCustosFixos(List<CategoriaPadrao> categorias, List<ResumoMes> meses, List<Recomendacao> lista) {
        List<Dado> faltas = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (CategoriaPadrao c : categorias) {
            if (!c.isCustoFixo()) continue;
            BigDecimal falta = calcularNecessidade(c, meses).valor;
            if (falta.signum() == 0) continue;
            faltas.add(new Dado(c.getNome(), reais(falta)));
            total = total.add(falta);
        }
        BigDecimal livre = livreNoMes(meses.getLast());
        if (!faltas.isEmpty())
            lista.add(new Recomendacao("CUSTO_FIXO_FALTA", "Faltam " + reais(total) + " para os custos fixos do mês",
                    "Ainda não receberam o valor completo do mês.", faltas,
                    livre.compareTo(total) >= 0 ? "Edite a distribuição e use os " + reais(livre) + " que estão no Saldo livre."
                            : "Destine " + reais(total) + " na próxima distribuição.", null));
    }

    private void avaliarMeta(CategoriaPadrao c, List<ResumoMes> meses, List<Recomendacao> lista) {
        if (c.getValorMeta() == null || c.getPrazoMeta() == null || c.getMetaAtingidaEm() != null) return;
        BigDecimal falta = faltaParaMeta(c);
        if (falta.signum() == 0) return;
        long restam = mesesAte(c.getPrazoMeta());
        if (restam <= 0) {
            lista.add(new Recomendacao("PRAZO_VENCIDO", c.getNome() + ": o prazo passou e faltam " + reais(falta),
                    "O prazo era " + nomeDoMes(c.getPrazoMeta()) + ".",
                    List.of(new Dado("Guardado", reais(c.getCofre().getSaldoAtual())), new Dado("Meta", reais(c.getValorMeta()))),
                    "Destine o que falta ou escolha um novo prazo.", null));
            return;
        }
        BigDecimal jaDestinado = destinadoEm(meses.getLast(), c);
        BigDecimal ritmo = contribuicaoMensal(c, meses);
        // Meta nova, sem plano nem histórico: o ritmo é o que ela recebeu neste mês.
        if (ritmo.signum() == 0) ritmo = jaDestinado;
        BigDecimal noPrazo = c.getCofre().getSaldoAtual().add(ritmo.subtract(jaDestinado).max(BigDecimal.ZERO))
                .add(ritmo.multiply(BigDecimal.valueOf(restam - 1)));
        BigDecimal faltara = c.getValorMeta().subtract(noPrazo);
        if (faltara.signum() <= 0) return;
        String prazo = nomeDoMes(c.getPrazoMeta());
        // Com o mês já atendido, o que falta se divide só pelos próximos.
        boolean mesAtendido = jaDestinado.compareTo(ritmo) >= 0 && restam > 1;
        BigDecimal necessario = mesAtendido ? falta.divide(BigDecimal.valueOf(restam - 1), 2, RoundingMode.CEILING) : necessarioPorMes(c, jaDestinado);
        String acao = restam == 1 ? "Destine mais " + reais(falta) + " neste mês ou mude o prazo."
                : "Passe para " + reais(necessario) + " por mês" + (mesAtendido ? " a partir do mês que vem" : "") + " ou mude o prazo.";
        lista.add(new Recomendacao("META_APERTADA", c.getNome() + ": vão faltar " + reais(faltara) + " em " + prazo,
                ritmo.signum() == 0 ? "Esta meta ainda não recebe nada por mês." : "Com " + reais(ritmo) + " por mês, a meta não fecha no prazo.",
                List.of(new Dado("Falta hoje", reais(falta)), new Dado("Ritmo atual", reais(ritmo) + " por mês")), acao,
                "com " + reais(necessario) + " por mês, a meta fecha em " + prazo + "."));
    }

    /** Compara o que foi destinado no mês com o plano da categoria; sem plano, com a média recente e uma folga de 20%. Saída do cofre não conta: ela não é da categoria (PRD, 13A). Devolve se passou. */
    private boolean avaliarExcesso(CategoriaPadrao c, List<ResumoMes> meses, List<Recomendacao> lista) {
        boolean plano = temPlanejado(c);
        BigDecimal base = plano ? c.getValorPlanejado() : media(c, meses), destinado = destinadoEm(meses.getLast(), c);
        if (base.signum() == 0 || !passou(destinado, base, plano)) return false;
        BigDecimal excesso = destinado.subtract(base);
        lista.add(new Recomendacao("DESTINADO_ACIMA", c.getNome() + ": " + reais(excesso) + (plano ? " acima do plano" : " acima da média"),
                "Destinado neste mês: " + reais(destinado) + ".", List.of(new Dado(plano ? "Plano" : "Média", reais(base))),
                "Edite a distribuição para liberar " + reais(excesso) + (plano ? " ou atualize o plano." : "."), null));
        return true;
    }

    private static boolean passou(BigDecimal valor, BigDecimal base, boolean plano) {
        BigDecimal excesso = valor.subtract(base);
        return excesso.signum() > 0 && (plano || ConsolidacaoService.percentual(excesso, base).compareTo(LIMITE_CRESCIMENTO) >= 0);
    }

    /** Sobre o que entrou no mês, e não sobre o que já foi distribuído. Custo fixo fica fora: não se escolhe reduzir um aluguel. */
    private void avaliarPeso(CategoriaPadrao c, ResumoMes atual, List<Recomendacao> lista) {
        BigDecimal destinado = destinadoEm(atual, c), parte = ConsolidacaoService.percentual(destinado, atual.valorInformado());
        if (c.isCustoFixo() || atual.categorias().stream().filter(x -> x.tipo() != TipoCategoria.SALDO_LIVRE).count() < 2 || parte.compareTo(LIMITE_CONCENTRACAO) <= 0) return;
        BigDecimal limite = atual.valorInformado().multiply(LIMITE_CONCENTRACAO).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
        lista.add(new Recomendacao("CATEGORIA_PESADA", c.getNome() + " leva " + parte.toPlainString().replace('.', ',') + "% do que entrou no mês",
                "Mais de 40% do mês em uma só despesa.",
                List.of(new Dado("Destinado", reais(destinado)), new Dado("Entrou no mês", reais(atual.valorInformado()))),
                "Para ficar em 40%, o limite seria " + reais(limite) + ".", "isso liberaria " + reais(destinado.subtract(limite)) + " neste mês."));
    }

    /** Diz para onde o Saldo livre do mês pode ir: o que ainda falta no mês, na mesma ordem da sugestão de divisão. */
    private void avaliarValorLivre(List<CategoriaPadrao> categorias, List<ResumoMes> meses, List<Recomendacao> lista) {
        BigDecimal livre = livreNoMes(meses.getLast()), resto = livre;
        if (livre.signum() <= 0) return;
        List<Dado> destinos = new ArrayList<>();
        for (CategoriaPadrao c : categorias) {
            BigDecimal parte = calcularNecessidade(c, meses).valor.min(resto);
            if (parte.signum() == 0) continue;
            destinos.add(new Dado(c.getNome(), reais(parte)));
            resto = resto.subtract(parte);
        }
        // Sem nada faltando no mês, o Saldo livre cumpre o papel dele: não há o que sugerir.
        if (!destinos.isEmpty())
            lista.add(new Recomendacao("VALOR_LIVRE", reais(livre) + " no Saldo livre", "Cabe no que ainda falta no mês:",
                    destinos, "Edite a distribuição com esta divisão." + (resto.signum() > 0 ? " Ainda sobrariam " + reais(resto) + "." : ""), null));
    }

    @Transactional(readOnly = true)
    public Projecao projetar(Integer categoriaId, BigDecimal contribuicaoSimulada, int quantidadeMeses) {
        if (quantidadeMeses < 1 || quantidadeMeses > 120) throw new BusinessRuleException("Escolha um período entre 1 e 120 meses.");
        if (contribuicaoSimulada != null && (contribuicaoSimulada.signum() < 0 || contribuicaoSimulada.stripTrailingZeros().scale() > 2))
            throw new BusinessRuleException("A contribuição simulada não pode ser negativa e deve ter no máximo duas casas decimais.");
        CategoriaPadrao c = categoriaService.buscarCategoriaPorId(categoriaId);
        BigDecimal atual = contribuicaoMensal(c, consolidacaoService.ultimosMeses(MESES_DA_MEDIA + 1));
        BigDecimal simulada = contribuicaoSimulada == null ? atual : contribuicaoSimulada;
        BigDecimal saldo = c.getCofre().getSaldoAtual();

        List<Projecao.Ponto> pontos = new ArrayList<>();
        for (int i = 0; i <= quantidadeMeses; i++) {
            BigDecimal n = BigDecimal.valueOf(i);
            pontos.add(new Projecao.Ponto(YearMonth.now().plusMonths(i).toString(), saldo.add(atual.multiply(n)), saldo.add(simulada.multiply(n))));
        }
        return new Projecao(c.getId(), c.getNome(), saldo, c.getValorMeta(), atual, simulada, pontos,
                mesDaMeta(c, atual), mesDaMeta(c, simulada), List.of(
                temPlanejado(c) ? "A contribuição atual é o valor planejado por mês." : "A contribuição atual é a média dos últimos 3 meses com registro.",
                "A primeira contribuição entra no próximo mês.", "Não considera retiradas nem rendimentos.",
                "É uma estimativa, não um valor realizado."));
    }

    private String mesDaMeta(CategoriaPadrao c, BigDecimal contribuicao) {
        if (c.getValorMeta() == null) return null;
        BigDecimal falta = faltaParaMeta(c);
        if (falta.signum() == 0) return YearMonth.now().toString();
        if (contribuicao.signum() == 0) return null;
        BigDecimal meses = falta.divide(contribuicao, 0, RoundingMode.CEILING);
        return meses.compareTo(BigDecimal.valueOf(MAXIMO_MESES_META)) > 0 ? null : YearMonth.now().plusMonths(meses.intValue()).toString();
    }

    private static boolean temPlanejado(CategoriaPadrao c) {
        return c.getValorPlanejado() != null && c.getValorPlanejado().signum() > 0;
    }

    private BigDecimal contribuicaoMensal(CategoriaPadrao c, List<ResumoMes> meses) {
        return temPlanejado(c) ? c.getValorPlanejado() : media(c, meses);
    }

    /** Média dos meses anteriores em que algo foi destinado; o atual ainda está em andamento. Um mês em que só esta categoria ficou sem nada conta como zero: uma conta anual não vira conta de todo mês. */
    private BigDecimal media(CategoriaPadrao c, List<ResumoMes> meses) {
        List<BigDecimal> valores = meses.subList(0, meses.size() - 1).stream().filter(m -> m.totalDistribuido().signum() > 0).map(m -> destinadoEm(m, c)).toList();
        return valores.isEmpty() ? BigDecimal.ZERO : valores.stream().reduce(BigDecimal.ZERO, BigDecimal::add)
                .divide(BigDecimal.valueOf(valores.size()), 2, RoundingMode.HALF_UP);
    }

    /** Arredonda para cima, para a última parcela nunca ficar devendo centavos. */
    private BigDecimal necessarioPorMes(CategoriaPadrao c, BigDecimal jaDestinadoNoMes) {
        BigDecimal faltavaNoInicioDoMes = faltaParaMeta(c).add(jaDestinadoNoMes).min(c.getValorMeta());
        return faltavaNoInicioDoMes.divide(BigDecimal.valueOf(mesesAte(c.getPrazoMeta())), 2, RoundingMode.CEILING);
    }

    /** Conta o mês atual e o mês do prazo. Zero ou menos significa prazo vencido. */
    private static long mesesAte(LocalDate prazo) {
        return ChronoUnit.MONTHS.between(YearMonth.now(), YearMonth.from(prazo)) + 1;
    }

    private static BigDecimal faltaParaMeta(CategoriaPadrao c) {
        return c.getValorMeta().subtract(c.getCofre().getSaldoAtual()).max(BigDecimal.ZERO);
    }

    private static BigDecimal destinadoEm(ResumoMes mes, CategoriaPadrao c) {
        return mes.categorias().stream().filter(x -> x.cofreId().equals(c.getCofre().getId())).map(ResumoMes.CategoriaNoMes::destinado).findFirst().orElse(BigDecimal.ZERO);
    }

    private static int prioridade(TipoCategoria tipo) {
        return switch (tipo) {
            case DESPESA -> 0;
            case OBJETIVO -> 1;
            case RESERVA -> 2;
            case SALDO_LIVRE -> 3;
        };
    }

    private static String nomeDoMes(LocalDate data) { return YearMonth.from(data).format(MES); }

    private static String reais(BigDecimal valor) { return NumberFormat.getCurrencyInstance(BRASIL).format(valor); }
}
