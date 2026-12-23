package FluxaFinance.br.com.fluxaFinance.cofre.service;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.DepositoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.TaxaCdi;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.TipoMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.DepositoCofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.MovimentacaoCofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.TaxaCdiRepository;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.exceptions.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/** O cofre rende como o do banco: % do CDI por dia útil, já sem o IR. O Saldo livre é dinheiro na conta e nunca rende. */
@Service
public class RendimentoService {
    private static final BigDecimal DEZ_MIL = new BigDecimal("10000");
    private static final BigDecimal PERCENTUAL_MAXIMO = new BigDecimal("200");

    private final CofreRepository cofres;
    private final DepositoCofreRepository depositos;
    private final TaxaCdiRepository taxas;
    private final MovimentacaoCofreRepository movimentacoes;

    public RendimentoService(CofreRepository cofres, DepositoCofreRepository depositos, TaxaCdiRepository taxas, MovimentacaoCofreRepository movimentacoes) {
        this.cofres = cofres;
        this.depositos = depositos;
        this.taxas = taxas;
        this.movimentacoes = movimentacoes;
    }

    private static boolean acompanha(Cofre c) {
        return c.getCategoriaPadrao() != null && c.getCategoriaPadrao().getTipo() != TipoCategoria.SALDO_LIVRE;
    }

    /** Cofre criado antes do rendimento: começa a render hoje, com o saldo atual como um depósito só. */
    private void preparar(Cofre c, LocalDate hoje) {
        if (c.getPercentualCdi() != null) return;
        c.setPercentualCdi(Cofre.CDI_PADRAO);
        c.setRendeuAte(hoje.minusDays(1));
        if (c.getSaldoAtual().signum() > 0) depositos.save(new DepositoCofre(c, hoje, c.getSaldoAtual()));
        cofres.save(c);
    }

    @Transactional
    public void aplicarEmTodos(LocalDate hoje) {
        for (Cofre c : cofres.findAll()) emDia(c, hoje);
    }

    @Transactional
    public void emDia(Cofre c) { emDia(c, LocalDate.now()); }

    /** Aplica as taxas já guardadas que ainda não entraram neste cofre. A taxa de um dia só entra depois que ele termina. */
    private void emDia(Cofre c, LocalDate hoje) {
        if (!acompanha(c)) return;
        preparar(c, hoje);
        if (c.getPercentualCdi().signum() == 0) return;
        List<TaxaCdi> faltam = taxas.findAllByDataGreaterThanAndDataLessThanOrderByData(c.getRendeuAte(), hoje);
        if (faltam.isEmpty()) return;
        List<DepositoCofre> lista = depositos.findAllByCofreIdOrderByDataAscIdAsc(c.getId());
        for (TaxaCdi t : faltam) {
            BigDecimal taxa = t.getValor().multiply(c.getPercentualCdi()).divide(DEZ_MIL);
            for (DepositoCofre d : lista) if (!d.getData().isAfter(t.getData())) d.render(taxa);
            c.setRendeuAte(t.getData());
            BigDecimal rendeu = somar(lista, d -> d.liquido(t.getData())).setScale(2, RoundingMode.HALF_EVEN).subtract(c.getSaldoAtual());
            if (rendeu.signum() > 0) registrar(c, rendeu, "Rendimento", t.getData().atTime(23, 59));
        }
        cofres.save(c);
    }

    /** Chamado depois de cada entrada ou saída. Um gasto usa o depósito mais antigo; desfazer uma distribuição usa o mais novo. */
    @Transactional
    public void movimentou(Cofre c, BigDecimal diferenca, boolean desfazendo) {
        if (!acompanha(c)) return;
        if (diferenca.signum() > 0) {
            depositos.save(new DepositoCofre(c, LocalDate.now(), diferenca));
            return;
        }
        List<DepositoCofre> lista = depositos.findAllByCofreIdOrderByDataAscIdAsc(c.getId());
        if (c.getSaldoAtual().signum() == 0) {
            depositos.deleteAll(lista);
            return;
        }
        BigDecimal falta = diferenca.negate();
        for (DepositoCofre d : desfazendo ? lista.reversed() : lista) {
            BigDecimal tem = d.liquido(c.getRendeuAte());
            if (falta.compareTo(tem) < 0) {
                d.reduzir(BigDecimal.ONE.subtract(falta.divide(tem, MathContext.DECIMAL64)));
                return;
            }
            falta = falta.subtract(tem);
            depositos.delete(d);
        }
    }

    @Transactional
    public Cofre definirPercentual(Integer cofreId, BigDecimal percentual) {
        if (percentual == null || percentual.signum() < 0 || percentual.compareTo(PERCENTUAL_MAXIMO) > 0 || percentual.stripTrailingZeros().scale() > 2)
            throw new BusinessRuleException("Informe um percentual do CDI entre 0 e 200.");
        Cofre c = buscar(cofreId);
        // O que já passou rende pelo percentual antigo; o tempo sem render não conta.
        if (c.getPercentualCdi().signum() == 0) c.setRendeuAte(LocalDate.now().minusDays(1));
        c.setPercentualCdi(percentual);
        return cofres.save(c);
    }

    /** Iguala o cofre ao saldo que o banco mostra. A diferença é um acerto do rendimento, nunca dinheiro novo nem gasto. */
    @Transactional
    public Cofre igualarAoBanco(Integer cofreId, BigDecimal saldoNoBanco) {
        if (saldoNoBanco == null || saldoNoBanco.signum() < 0 || saldoNoBanco.stripTrailingZeros().scale() > 2)
            throw new BusinessRuleException("Informe um saldo válido, com no máximo duas casas decimais.");
        Cofre c = buscar(cofreId);
        BigDecimal antes = c.getSaldoAtual(), diferenca = saldoNoBanco.subtract(antes);
        if (diferenca.signum() == 0) return c;
        LocalDate dia = c.getRendeuAte();
        List<DepositoCofre> lista = depositos.findAllByCofreIdOrderByDataAscIdAsc(cofreId);
        if (lista.isEmpty()) throw new BusinessRuleException("O cofre está vazio. Dinheiro novo entra pela Planilha.");
        if (diferenca.signum() > 0) {
            BigDecimal total = somar(lista, d -> d.liquido(dia));
            for (DepositoCofre d : lista)
                d.somarGanhoLiquido(diferenca.multiply(d.liquido(dia)).divide(total, 15, RoundingMode.HALF_EVEN), dia);
        } else {
            BigDecimal rendido = somar(lista, d -> d.ganhoLiquido(dia));
            if (emCentavos(rendido).compareTo(diferenca.negate()) < 0)
                throw new BusinessRuleException("A diferença é maior que o rendimento do cofre. Registre o gasto que falta.");
            BigDecimal fica = BigDecimal.ONE.add(diferenca.divide(rendido, MathContext.DECIMAL64)).max(BigDecimal.ZERO);
            lista.forEach(d -> d.reduzirGanho(fica));
        }
        registrar(c, diferenca, "Acerto com o saldo do banco", LocalDateTime.now());
        var categoria = c.getCategoriaPadrao();
        if (categoria.getMetaAtingidaEm() != null && categoria.getMetaConcluidaEm() == null
                && antes.compareTo(categoria.getValorMeta()) >= 0 && c.getSaldoAtual().compareTo(categoria.getValorMeta()) < 0)
            categoria.setMetaAtingidaEm(null);
        return cofres.save(c);
    }

    /** Quanto do saldo de cada cofre é rendimento: é o máximo que um acerto pode tirar. */
    @Transactional(readOnly = true)
    public Map<Integer, BigDecimal> rendidoNoSaldo(Collection<Integer> cofreIds) {
        Map<Integer, BigDecimal> rendido = new HashMap<>();
        if (cofreIds.isEmpty()) return rendido;
        for (DepositoCofre d : depositos.findAllByCofreIdIn(cofreIds))
            rendido.merge(d.getCofre().getId(), d.ganhoLiquido(d.getCofre().getRendeuAte()), BigDecimal::add);
        rendido.replaceAll((id, v) -> emCentavos(v));
        return rendido;
    }

    /** Serve só para estimar: o saldo usa sempre a taxa de cada dia. */
    @Transactional(readOnly = true)
    public Optional<TaxaCdi> ultimaTaxa() { return taxas.findFirstByOrderByDataDesc(); }

    private Cofre buscar(Integer cofreId) {
        Cofre c = cofres.findById(cofreId).orElseThrow(() -> new ResourceNotFoundException("Cofre não encontrado. ID: " + cofreId));
        if (!acompanha(c)) throw new BusinessRuleException("Este cofre não rende.");
        emDia(c);
        return c;
    }

    private void registrar(Cofre c, BigDecimal valor, String descricao, LocalDateTime quando) {
        c.setSaldoAtual(c.getSaldoAtual().add(valor));
        var categoria = c.getCategoriaPadrao();
        if (valor.signum() > 0 && categoria.getValorMeta() != null && categoria.getMetaAtingidaEm() == null
                && c.getSaldoAtual().compareTo(categoria.getValorMeta()) >= 0)
            categoria.setMetaAtingidaEm(LocalDateTime.now());
        MovimentacaoCofre m = new MovimentacaoCofre();
        m.setCofre(c);
        m.setValor(valor.abs());
        m.setTipo(valor.signum() > 0 ? TipoMovimentacao.ENTRADA : TipoMovimentacao.RETIRADA);
        m.setOrigem(OrigemMovimentacao.RENDIMENTO);
        m.setDescricao(descricao);
        m.setDataHora(quando);
        movimentacoes.save(m);
    }

    /** Arredonda como o saldo, para o acerto poder tirar todo o rendimento que aparece na tela. */
    private static BigDecimal emCentavos(BigDecimal v) { return v.setScale(2, RoundingMode.HALF_EVEN); }

    private static BigDecimal somar(List<DepositoCofre> lista, Function<DepositoCofre, BigDecimal> valor) {
        return lista.stream().map(valor).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
