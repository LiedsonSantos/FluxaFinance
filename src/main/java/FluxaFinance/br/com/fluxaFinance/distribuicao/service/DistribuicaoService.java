package FluxaFinance.br.com.fluxaFinance.distribuicao.service;

import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.VersaoDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.enums.MotivoVersao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.VersaoDistribuicaoRepository;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.repository.CategoriaPadraoRepository;
import FluxaFinance.br.com.fluxaFinance.categoria.service.CategoriaService;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.service.MovimentacaoCofreService;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.Distribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.domain.ItemDistribuicao;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.DistribuicaoRepository;
import FluxaFinance.br.com.fluxaFinance.distribuicao.repository.ItemDistribuicaoRepository;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.exceptions.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
public class DistribuicaoService {
    private final DistribuicaoRepository distribuicaoRepository;
    private final ItemDistribuicaoRepository itemRepository;
    private final CategoriaPadraoRepository categoriaRepository;
    private final CofreRepository cofreRepository;
    private final MovimentacaoCofreService movimentacaoService;
    private final VersaoDistribuicaoRepository versaoRepository;
    private final CategoriaService categoriaService;

    public DistribuicaoService(DistribuicaoRepository distribuicaoRepository,
                               ItemDistribuicaoRepository itemRepository,
                               CategoriaPadraoRepository categoriaRepository,
                               CofreRepository cofreRepository,
                               MovimentacaoCofreService movimentacaoService,
                               VersaoDistribuicaoRepository versaoRepository,
                               CategoriaService categoriaService) {
        this.distribuicaoRepository = distribuicaoRepository;
        this.itemRepository = itemRepository;
        this.categoriaRepository = categoriaRepository;
        this.cofreRepository = cofreRepository;
        this.movimentacaoService = movimentacaoService;
        this.versaoRepository = versaoRepository;
        this.categoriaService = categoriaService;
    }

    // Este método representa a confirmação explícita feita pelo usuário.
    @Transactional
    public Distribuicao confirmarDistribuicao(Distribuicao distribuicao, List<ItemDistribuicao> informados) {
        validarDistribuicao(distribuicao, informados);
        List<ItemDistribuicao> itens = comSobra(distribuicao.getValorDisponivel(), informados);
        distribuicao.setDistribuidoEm(LocalDateTime.now());
        Distribuicao distribuicaoSalva = distribuicaoRepository.save(distribuicao);

        for (ItemDistribuicao item : itens) {
            preencherDadosHistoricos(item, distribuicaoSalva);
            itemRepository.save(item);
            movimentacaoService.registrarEntradaDistribuicao(item.getCofreIdHistorico(), item.getValorAtribuido(), distribuicaoSalva.getId());
        }
        return distribuicaoSalva;
    }

    /** O que não foi para nenhuma categoria vai para o Saldo livre. O valor dele é sempre a sobra, mesmo que venha outro no pedido. */
    private List<ItemDistribuicao> comSobra(BigDecimal valorDisponivel, List<ItemDistribuicao> informados) {
        Integer livreId = categoriaService.buscarSaldoLivre().map(CategoriaPadrao::getId).orElse(null);
        List<ItemDistribuicao> itens = new ArrayList<>(informados);
        itens.removeIf(i -> i.getCategoriaId().equals(livreId));
        BigDecimal sobra = calcularSaldoRestante(valorDisponivel, itens);
        if (sobra.signum() == 0) return itens;
        ItemDistribuicao item = new ItemDistribuicao();
        item.setCategoriaId(categoriaService.obterSaldoLivre().getId());
        item.setValorAtribuido(sobra);
        itens.add(item);
        return itens;
    }

    private void preencherDadosHistoricos(ItemDistribuicao item, Distribuicao distribuicao) {
        Integer categoriaId = item.getCategoriaId();
        CategoriaPadrao categoria = categoriaRepository.findById(categoriaId)
                .orElseThrow(() -> new ResourceNotFoundException("Categoria não encontrada. ID: " + categoriaId));
        if (categoria.getMetaConcluidaEm() != null)
            throw new BusinessRuleException("A categoria '" + categoria.getNome() + "' já teve sua meta concluída e não aceita novas distribuições.");
        Cofre cofre = cofreRepository.findByCategoriaPadraoId(categoriaId).orElseThrow(() ->
                new ResourceNotFoundException("Cofre da categoria '" + categoria.getNome() + "' não encontrado."));
        item.setCategoriaNome(categoria.getNome());
        item.setCategoriaTipo(categoria.getTipo());
        item.setCofreIdHistorico(cofre.getId());
        item.setDistribuicao(distribuicao);
    }

    // Edita uma distribuição do mês corrente: guarda a versão anterior e leva só a diferença para os Cofres (RF-23A).
    @Transactional
    public Distribuicao editarDistribuicao(Integer id, BigDecimal valorDisponivel, List<ItemDistribuicao> informados) {
        Distribuicao distribuicao = buscarAlteravel(id);
        Distribuicao proposta = new Distribuicao();
        proposta.setValorDisponivel(valorDisponivel);
        validarDistribuicao(proposta, informados);
        List<ItemDistribuicao> novosItens = comSobra(valorDisponivel, informados);

        List<ItemDistribuicao> atuais = itemRepository.findAllByDistribuicaoId(id);
        versaoRepository.save(new VersaoDistribuicao(distribuicao, atuais, MotivoVersao.EDICAO));
        Map<Integer, BigDecimal> antes = somarPorCategoria(atuais);
        Map<Integer, BigDecimal> depois = somarPorCategoria(novosItens);

        // Categoria sem mudança de valor mantém seus itens originais, mesmo que já tenha sido excluída.
        List<ItemDistribuicao> remover = new ArrayList<>();
        for (ItemDistribuicao item : atuais)
            if (!mesmoValor(antes, depois, item.getCategoriaId())) remover.add(item);
        ajustarCofres(distribuicao, atuais, antes, depois);
        itemRepository.deleteAll(remover);

        for (Map.Entry<Integer, BigDecimal> entrada : depois.entrySet()) {
            Integer categoriaId = entrada.getKey();
            if (mesmoValor(antes, depois, categoriaId)) continue;
            ItemDistribuicao item = new ItemDistribuicao();
            item.setCategoriaId(categoriaId);
            item.setValorAtribuido(entrada.getValue());
            preencherDadosHistoricos(item, distribuicao);
            // O nome e o tipo históricos são os do momento da distribuição original.
            remover.stream().filter(r -> r.getCategoriaId().equals(categoriaId)).findFirst().ifPresent(original -> {
                item.setCategoriaNome(original.getCategoriaNome());
                item.setCategoriaTipo(original.getCategoriaTipo());
            });
            itemRepository.save(item);
            if (!antes.containsKey(categoriaId))
                movimentacaoService.ajustarPorDistribuicao(item.getCofreIdHistorico(), entrada.getValue(), id, distribuicao.getDistribuidoEm());
        }
        distribuicao.setValorDisponivel(valorDisponivel);
        distribuicao.setAtualizadaEm(LocalDateTime.now());
        return distribuicaoRepository.save(distribuicao);
    }

    // Cancelar desfaz as entradas nos Cofres, mas mantém o registro consultável.
    @Transactional
    public Distribuicao cancelarDistribuicao(Integer id) {
        Distribuicao distribuicao = buscarAlteravel(id);
        List<ItemDistribuicao> atuais = itemRepository.findAllByDistribuicaoId(id);
        versaoRepository.save(new VersaoDistribuicao(distribuicao, atuais, MotivoVersao.CANCELAMENTO));
        ajustarCofres(distribuicao, atuais, somarPorCategoria(atuais), Map.of());
        distribuicao.setCanceladaEm(LocalDateTime.now());
        return distribuicaoRepository.save(distribuicao);
    }

    private Distribuicao buscarAlteravel(Integer id) {
        Distribuicao distribuicao = buscarDistribuicaoPorId(id);
        if (distribuicao.getCanceladaEm() != null)
            throw new BusinessRuleException("Esta distribuição foi cancelada e não pode mais ser alterada.");
        if (!YearMonth.from(distribuicao.getDistribuidoEm()).equals(YearMonth.now()))
            throw new BusinessRuleException("Só é possível alterar distribuições do mês atual. Os meses anteriores ficam preservados no histórico.");
        return distribuicao;
    }

    // Ajusta os Cofres das categorias que já estavam na distribuição.
    private void ajustarCofres(Distribuicao distribuicao, List<ItemDistribuicao> atuais,
                               Map<Integer, BigDecimal> antes, Map<Integer, BigDecimal> depois) {
        for (Map.Entry<Integer, BigDecimal> entrada : antes.entrySet()) {
            Integer categoriaId = entrada.getKey();
            if (mesmoValor(antes, depois, categoriaId)) continue;
            ItemDistribuicao original = atuais.stream().filter(i -> i.getCategoriaId().equals(categoriaId)).findFirst().orElseThrow();
            CategoriaPadrao categoria = categoriaRepository.findById(categoriaId).orElseThrow(() ->
                    new BusinessRuleException("A categoria '" + original.getCategoriaNome() + "' já foi excluída; o valor dela nesta distribuição não pode mudar."));
            if (categoria.getMetaConcluidaEm() != null)
                throw new BusinessRuleException("A meta de '" + categoria.getNome() + "' já foi concluída; o valor dela nesta distribuição não pode mudar.");
            BigDecimal diferenca = depois.getOrDefault(categoriaId, BigDecimal.ZERO).subtract(entrada.getValue());
            movimentacaoService.ajustarPorDistribuicao(original.getCofreIdHistorico(), diferenca, distribuicao.getId(), distribuicao.getDistribuidoEm());
        }
    }

    private Map<Integer, BigDecimal> somarPorCategoria(List<ItemDistribuicao> itens) {
        Map<Integer, BigDecimal> soma = new LinkedHashMap<>();
        itens.forEach(i -> soma.merge(i.getCategoriaId(), i.getValorAtribuido(), BigDecimal::add));
        return soma;
    }

    private boolean mesmoValor(Map<Integer, BigDecimal> antes, Map<Integer, BigDecimal> depois, Integer categoriaId) {
        BigDecimal a = antes.get(categoriaId), d = depois.get(categoriaId);
        return a != null && d != null && a.compareTo(d) == 0;
    }

    @Transactional(readOnly = true)
    public List<VersaoDistribuicao> listarVersoes(Integer id) {
        buscarDistribuicaoPorId(id);
        return versaoRepository.findAllByDistribuicaoIdOrderByIdDesc(id);
    }

    @Transactional(readOnly = true)
    public List<Distribuicao> listarDistribuicoesDoMes(YearMonth mes) {
        return distribuicaoRepository.findAllByDistribuidoEmGreaterThanEqualAndDistribuidoEmLessThanOrderByDistribuidoEmDesc(
                mes.atDay(1).atStartOfDay(), mes.plusMonths(1).atDay(1).atStartOfDay());
    }

    private void validarDistribuicao(Distribuicao distribuicao, List<ItemDistribuicao> itens) {
        if (distribuicao == null) throw new BusinessRuleException("A distribuição é obrigatória.");
        if (distribuicao.getValorDisponivel() == null || distribuicao.getValorDisponivel().compareTo(BigDecimal.ZERO) <= 0)
            throw new BusinessRuleException("O valor disponível deve ser maior que zero.");
        if (distribuicao.getValorDisponivel().stripTrailingZeros().scale() > 2)
            throw new BusinessRuleException("O valor disponível deve ter no máximo duas casas decimais.");
        if (itens == null || itens.isEmpty()) throw new BusinessRuleException("Adicione pelo menos um item à distribuição.");
        for (ItemDistribuicao item : itens) {
            if (item == null || item.getCategoriaId() == null)
                throw new BusinessRuleException("Todos os itens devem possuir o ID de uma categoria válida.");
            if (item.getValorAtribuido() == null || item.getValorAtribuido().compareTo(BigDecimal.ZERO) <= 0)
                throw new BusinessRuleException("O valor destinado a cada categoria deve ser maior que zero.");
            if (item.getValorAtribuido().stripTrailingZeros().scale() > 2)
                throw new BusinessRuleException("O valor destinado deve ter no máximo duas casas decimais.");
        }
        if (calcularTotalDistribuido(itens).compareTo(distribuicao.getValorDisponivel()) > 0)
            throw new BusinessRuleException("A soma dos itens ultrapassa o valor disponível para distribuição.");
    }

    @Transactional(readOnly = true)
    public Distribuicao buscarDistribuicaoPorId(Integer id) {
        if (id == null || id <= 0) throw new BusinessRuleException("Informe um ID de distribuição válido.");
        return distribuicaoRepository.findById(id).orElseThrow(() ->
                new ResourceNotFoundException("Não foi possível encontrar a distribuição com o ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Distribuicao> listarDistribuicoes() { return distribuicaoRepository.findAllByOrderByDistribuidoEmDesc(); }

    @Transactional(readOnly = true)
    public List<ItemDistribuicao> listarItensDaDistribuicao(Integer distribuicaoId) {
        buscarDistribuicaoPorId(distribuicaoId);
        return itemRepository.findAllByDistribuicaoId(distribuicaoId);
    }

    @Transactional(readOnly = true)
    public BigDecimal calcularTotalDistribuido(List<ItemDistribuicao> itens) {
        if (itens == null) return BigDecimal.ZERO;
        return itens.stream().map(ItemDistribuicao::getValorAtribuido)
                .filter(v -> v != null).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    @Transactional(readOnly = true)
    public BigDecimal calcularSaldoRestante(BigDecimal valorDisponivel, List<ItemDistribuicao> itens) {
        if (valorDisponivel == null || valorDisponivel.compareTo(BigDecimal.ZERO) < 0)
            throw new BusinessRuleException("O valor disponível não pode ser negativo ou nulo.");
        BigDecimal restante = valorDisponivel.subtract(calcularTotalDistribuido(itens));
        if (restante.compareTo(BigDecimal.ZERO) < 0)
            throw new BusinessRuleException("A soma dos itens ultrapassa o valor disponível.");
        return restante;
    }
}
