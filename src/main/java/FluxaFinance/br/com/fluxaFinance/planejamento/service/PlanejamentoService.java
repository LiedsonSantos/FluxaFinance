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
        List<CategoriaPadrao> categorias = categoriaService.listarCategorias().stream()
                .filter(c -> c.getMetaConcluidaEm() == null)
                .sorted(Comparator.comparing((CategoriaPadrao c) -> !c.isCustoFixo())
                        .thenComparingInt(c -> prioridade(c.getTipo()))
                        .thenComparing(c -> c.getPrazoMeta() == null ? LocalDate.MAX : c.getPrazoMeta())
                        .thenComparing(CategoriaPadrao::getId))
                .toList();

        BigDecimal restante = valorDisponivel;
        List<Proposta.ItemProposta> itens = new ArrayList<>();
        for (CategoriaPadrao categoria : categorias) {
            Necessidade necessidade = calcularNecessidade(categoria, meses);
            BigDecimal sugerido = necessidade.valor.min(restante);
            String justificativa = necessidade.motivo;
            if (sugerido.compareTo(necessidade.valor) < 0)
                justificativa += " O valor disponível não cobre tudo: faltariam " + reais(necessidade.valor.subtract(sugerido)) + ".";
            restante = restante.subtract(sugerido);
            itens.add(new Proposta.ItemProposta(categoria.getId(), categoria.getNome(), categoria.getTipo(), sugerido,
                    ConsolidacaoService.percentual(sugerido, valorDisponivel), justificativa));
        }
        return new Proposta(valorDisponivel, valorDisponivel.subtract(restante), restante, itens, List.of(
                "Custos fixos vêm primeiro, depois as outras despesas, os objetivos (prazo mais próximo antes) e, por fim, reservas.",
                "Cada categoria usa o valor planejado por mês; sem ele, o necessário para cumprir o prazo da meta ou a média dos últimos 3 meses.",
                "O que você já destinou neste mês é descontado.",
                "Nada é gravado até você confirmar a distribuição."));
    }

    private record Necessidade(BigDecimal valor, String motivo) { }

    private Necessidade calcularNecessidade(CategoriaPadrao categoria, List<ResumoMes> meses) {
        BigDecimal jaDestinado = destinadoEm(meses.getLast(), categoria);
        BigDecimal alvoMensal;
        String motivo;
        if (temPlanejado(categoria)) {
            alvoMensal = categoria.getValorPlanejado();
            motivo = categoria.isCustoFixo() ? "Custo fixo de " + reais(alvoMensal) + " por mês." : "Você planejou " + reais(alvoMensal) + " por mês.";
        } else if (categoria.getValorMeta() != null && categoria.getPrazoMeta() != null && mesesAte(categoria.getPrazoMeta()) > 0) {
            alvoMensal = necessarioPorMes(categoria, jaDestinado);
            motivo = "Para chegar a " + reais(categoria.getValorMeta()) + " até " + nomeDoMes(categoria.getPrazoMeta())
                    + ", são necessários " + reais(alvoMensal) + " por mês.";
        } else {
            alvoMensal = media(categoria, meses);
            if (alvoMensal.signum() == 0)
                return new Necessidade(BigDecimal.ZERO, "Sem valor planejado nem histórico recente. Defina um valor por mês para receber uma sugestão.");
            motivo = "Média do que você destinou nos últimos 3 meses com registro: " + reais(alvoMensal) + ".";
        }
        BigDecimal valor = alvoMensal.subtract(jaDestinado).max(BigDecimal.ZERO);
        if (jaDestinado.signum() > 0) motivo += " Neste mês já foram " + reais(jaDestinado) + ".";
        if (categoria.getValorMeta() != null) {
            BigDecimal falta = faltaParaMeta(categoria);
            if (falta.signum() == 0)
                return new Necessidade(BigDecimal.ZERO, "A meta de " + reais(categoria.getValorMeta()) + " já foi alcançada.");
            if (valor.compareTo(falta) > 0) {
                valor = falta;
                motivo += " Faltam apenas " + reais(falta) + " para a meta.";
            }
        }
        return new Necessidade(valor, motivo);
    }

    @Transactional(readOnly = true)
    public List<Recomendacao> recomendar() {
        List<ResumoMes> meses = consolidacaoService.ultimosMeses(MESES_DA_MEDIA + 1);
        ResumoMes atual = meses.getLast(), anterior = meses.get(meses.size() - 2);
        List<Recomendacao> lista = new ArrayList<>();
        List<CategoriaPadrao> categorias = categoriaService.listarCategorias();
        List<Integer> fixos = categorias.stream().filter(CategoriaPadrao::isCustoFixo).map(CategoriaPadrao::getId).toList();
        for (CategoriaPadrao c : categorias) avaliarMeta(c, atual, meses, lista);
        for (ResumoMes.CategoriaNoMes c : atual.categorias())
            if (c.tipo() == TipoCategoria.DESPESA) avaliarDespesa(c, fixos.contains(c.categoriaId()), atual, anterior, lista);
        if (atual.naoAlocado().signum() > 0)
            lista.add(new Recomendacao("VALOR_LIVRE", "Há dinheiro sem destino neste mês",
                    "Parte do valor informado ainda não foi destinada. Deixar assim é uma escolha válida; direcionar é uma possibilidade.",
                    List.of(new Dado("Sem destino", reais(atual.naoAlocado()))),
                    "Em 12 meses, guardar esse valor todo mês somaria " + reais(atual.naoAlocado().multiply(new BigDecimal("12"))) + ", sem contar rendimentos."));
        return lista;
    }

    private void avaliarMeta(CategoriaPadrao c, ResumoMes atual, List<ResumoMes> meses, List<Recomendacao> lista) {
        if (c.getValorMeta() == null || c.getPrazoMeta() == null || c.getMetaConcluidaEm() != null || c.getMetaAtingidaEm() != null) return;
        if (mesesAte(c.getPrazoMeta()) <= 0) {
            lista.add(new Recomendacao("PRAZO_VENCIDO", "O prazo de " + c.getNome() + " passou",
                    "A meta ainda não foi alcançada. Você pode escolher um novo prazo ou rever o valor.",
                    List.of(new Dado("Falta", reais(faltaParaMeta(c))), new Dado("Prazo", nomeDoMes(c.getPrazoMeta()))), null));
            return;
        }
        BigDecimal necessario = necessarioPorMes(c, destinadoEm(atual, c));
        BigDecimal contribuicao = contribuicaoMensal(c, meses);
        if (contribuicao.compareTo(necessario) < 0)
            lista.add(new Recomendacao("META_APERTADA", c.getNome() + " não chega no prazo com o ritmo atual",
                    "A contribuição mensal está abaixo do necessário para alcançar a meta até " + nomeDoMes(c.getPrazoMeta()) + ".",
                    List.of(new Dado("Contribuição atual", reais(contribuicao)), new Dado("Necessário por mês", reais(necessario)),
                            new Dado("Falta para a meta", reais(faltaParaMeta(c)))),
                    "Aumentar " + reais(necessario.subtract(contribuicao)) + " por mês mantém o prazo."));
    }

    private void avaliarDespesa(ResumoMes.CategoriaNoMes c, boolean fixo, ResumoMes atual, ResumoMes anterior, List<Recomendacao> lista) {
        BigDecimal antes = destinadoNoCofre(anterior, c.cofreId());
        BigDecimal aumento = c.destinado().subtract(antes);
        if (antes.signum() > 0 && ConsolidacaoService.percentual(aumento, antes).compareTo(LIMITE_CRESCIMENTO) >= 0)
            lista.add(new Recomendacao("DESPESA_CRESCEU", c.nome() + " cresceu em relação ao mês passado",
                    "O valor destinado subiu 20% ou mais. Vale conferir se o aumento foi planejado.",
                    List.of(new Dado("Mês passado", reais(antes)), new Dado("Este mês", reais(c.destinado()))),
                    "Voltar ao valor do mês passado liberaria " + reais(aumento) + " por mês."));
        // Não adianta sugerir cortar 10% de um valor que não se escolhe, como um aluguel.
        if (!fixo && c.percentual().compareTo(LIMITE_CONCENTRACAO) >= 0 && atual.categorias().size() > 1)
            lista.add(new Recomendacao("CATEGORIA_PESADA", c.nome() + " concentra boa parte do mês",
                    "Uma despesa com 40% ou mais do total distribuído deixa menos espaço para objetivos e reservas.",
                    List.of(new Dado("Participação", c.percentual().toPlainString().replace('.', ',') + "%"), new Dado("Valor", reais(c.destinado()))),
                    "Reduzir 10% liberaria " + reais(c.destinado().multiply(new BigDecimal("0.10")).setScale(2, RoundingMode.HALF_UP)) + " por mês."));
        if (c.retirado().compareTo(c.destinado()) > 0)
            lista.add(new Recomendacao("GASTO_ACIMA", "Em " + c.nome() + ", saiu mais do que entrou no mês",
                    "As retiradas do mês passaram do valor destinado, usando saldo acumulado de antes.",
                    List.of(new Dado("Destinado", reais(c.destinado())), new Dado("Retirado", reais(c.retirado()))),
                    "Diferença de " + reais(c.retirado().subtract(c.destinado())) + " neste mês."));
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

    /** Média dos meses anteriores que tiveram valor destinado; o mês atual ainda está em andamento. */
    private BigDecimal media(CategoriaPadrao c, List<ResumoMes> meses) {
        List<BigDecimal> valores = meses.subList(0, meses.size() - 1).stream()
                .map(m -> destinadoEm(m, c)).filter(v -> v.signum() > 0).toList();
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

    private static BigDecimal destinadoEm(ResumoMes mes, CategoriaPadrao c) { return destinadoNoCofre(mes, c.getCofre().getId()); }

    private static BigDecimal destinadoNoCofre(ResumoMes mes, Integer cofreId) {
        return mes.categorias().stream().filter(x -> x.cofreId().equals(cofreId)).map(ResumoMes.CategoriaNoMes::destinado)
                .findFirst().orElse(BigDecimal.ZERO);
    }

    private static int prioridade(TipoCategoria tipo) {
        return switch (tipo) {
            case DESPESA -> 0;
            case OBJETIVO -> 1;
            case RESERVA -> 2;
        };
    }

    private static String nomeDoMes(LocalDate data) { return YearMonth.from(data).format(MES); }

    private static String reais(BigDecimal valor) { return NumberFormat.getCurrencyInstance(BRASIL).format(valor); }
}
