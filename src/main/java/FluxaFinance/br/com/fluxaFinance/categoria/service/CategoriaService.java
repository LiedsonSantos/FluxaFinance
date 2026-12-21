package FluxaFinance.br.com.fluxaFinance.categoria.service;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import java.time.LocalDate;
import FluxaFinance.br.com.fluxaFinance.categoria.domain.CategoriaPadrao;
import FluxaFinance.br.com.fluxaFinance.categoria.repository.CategoriaPadraoRepository;
import FluxaFinance.br.com.fluxaFinance.categoria.repository.HistoricoCategoriaRepository;
import FluxaFinance.br.com.fluxaFinance.categoria.domain.HistoricoCategoria;
import FluxaFinance.br.com.fluxaFinance.categoria.enums.MotivoExclusaoCategoria;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.service.MovimentacaoCofreService;
import FluxaFinance.br.com.fluxaFinance.cofre.service.RendimentoService;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.exceptions.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class CategoriaService {
    private final CategoriaPadraoRepository categoriaRepository;
    private final CofreRepository cofreRepository;
    private final HistoricoCategoriaRepository historicoRepository;
    private final MovimentacaoCofreService movimentacaoService;
    private final RendimentoService rendimento;

    public CategoriaService(CategoriaPadraoRepository categoriaRepository, CofreRepository cofreRepository,
                            HistoricoCategoriaRepository historicoRepository, MovimentacaoCofreService movimentacaoService, RendimentoService rendimento) {
        this.categoriaRepository = categoriaRepository;
        this.cofreRepository = cofreRepository;
        this.historicoRepository = historicoRepository;
        this.movimentacaoService = movimentacaoService;
        this.rendimento = rendimento;
    }

    @Transactional
    public CategoriaPadrao criarCategoria(String nome) {
        return criarCategoria(nome, TipoCategoria.DESPESA, null);
    }

    // Cria a categoria já com meta e valor guardado anteriormente, tudo na mesma transação (RF-13).
    @Transactional
    public CategoriaPadrao criarCategoria(String nome, TipoCategoria tipo, BigDecimal valorPlanejado,
                                          BigDecimal valorMeta, LocalDate prazoMeta, BigDecimal valorJaAcumulado) {
        return criarCategoria(nome, tipo, valorPlanejado, false, valorMeta, prazoMeta, valorJaAcumulado);
    }

    @Transactional
    public CategoriaPadrao criarCategoria(String nome, TipoCategoria tipo, BigDecimal valorPlanejado, boolean custoFixo,
                                          BigDecimal valorMeta, LocalDate prazoMeta, BigDecimal valorJaAcumulado) {
        validarCustoFixo(custoFixo, tipo, valorPlanejado);
        CategoriaPadrao categoria = criarCategoria(nome, tipo, valorPlanejado);
        categoria.setCustoFixo(custoFixo);
        if (valorMeta != null) definirMeta(categoria.getId(), valorMeta, prazoMeta);
        else if (prazoMeta != null) throw new BusinessRuleException("Informe o valor da meta para definir um prazo.");
        if (valorJaAcumulado != null && valorJaAcumulado.signum() > 0)
            movimentacaoService.registrarEntrada(categoria.getCofre().getId(), valorJaAcumulado, MovimentacaoCofre.SALDO_ANTERIOR);
        return categoria;
    }

    @Transactional
    public CategoriaPadrao criarCategoria(String nome, TipoCategoria tipo, BigDecimal valorPlanejado) {
        validarTipoEPlanejado(tipo, valorPlanejado);
        if (nome == null || nome.isBlank()) throw new BusinessRuleException("O nome da categoria é obrigatório.");
        if (nome.trim().length() > 80) throw new BusinessRuleException("O nome da categoria deve ter no máximo 80 caracteres.");
        return salvarComCofre(nome, tipo, valorPlanejado);
    }

    /** A categoria que recebe a sobra das distribuições. Nasce na primeira sobra e depois é sempre a mesma. */
    @Transactional
    public CategoriaPadrao obterSaldoLivre() {
        return buscarSaldoLivre().orElseGet(() -> salvarComCofre("Saldo livre", TipoCategoria.SALDO_LIVRE, null));
    }

    @Transactional(readOnly = true)
    public Optional<CategoriaPadrao> buscarSaldoLivre() { return categoriaRepository.findFirstByTipoOrderById(TipoCategoria.SALDO_LIVRE); }

    private static void recusarSaldoLivre(CategoriaPadrao categoria) {
        if (categoria.getTipo() == TipoCategoria.SALDO_LIVRE)
            throw new BusinessRuleException("O Saldo livre é mantido pelo FluxaFinance e não pode ser alterado nem excluído.");
    }

    private CategoriaPadrao salvarComCofre(String nome, TipoCategoria tipo, BigDecimal valorPlanejado) {
        CategoriaPadrao categoria = new CategoriaPadrao();
        categoria.setNome(nome.trim());
        categoria.setTipo(tipo);
        categoria.setValorPlanejado(valorPlanejado);
        categoria = categoriaRepository.save(categoria);

        Cofre cofre = new Cofre();
        cofre.setNome(nome.trim());
        cofre.setSaldoAtual(BigDecimal.ZERO);
        cofre.setAtualizado(false);
        cofre.setCategoriaPadrao(categoria);
        cofreRepository.save(cofre);
        categoria.setCofre(cofre);
        return categoria;
    }

    @Transactional(readOnly = true)
    public CategoriaPadrao buscarCategoriaPorId(Integer id) {
        if (id == null || id <= 0) throw new BusinessRuleException("Informe um ID de categoria válido.");
        return categoriaRepository.findById(id).orElseThrow(() ->
                new ResourceNotFoundException("Categoria não encontrada. ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<CategoriaPadrao> listarCategorias() { return categoriaRepository.findAll(); }

    /** Com custoFixo nulo, a categoria continua como estava; ao deixar de ser despesa, deixa de ser custo fixo. */
    @Transactional
    public CategoriaPadrao atualizarCategoria(Integer id, String nome, TipoCategoria tipo, BigDecimal valorPlanejado, Boolean custoFixo) {
        validarTipoEPlanejado(tipo, valorPlanejado);
        boolean fixo = custoFixo != null ? custoFixo : tipo == TipoCategoria.DESPESA && buscarCategoriaPorId(id).isCustoFixo();
        validarCustoFixo(fixo, tipo, valorPlanejado);
        CategoriaPadrao categoria = atualizarNome(id, nome);
        categoria.setCustoFixo(fixo);
        categoria.setTipo(tipo);
        categoria.setValorPlanejado(valorPlanejado);
        return categoriaRepository.save(categoria);
    }

    private void validarCustoFixo(boolean custoFixo, TipoCategoria tipo, BigDecimal valorPlanejado) {
        if (!custoFixo) return;
        if (tipo != TipoCategoria.DESPESA) throw new BusinessRuleException("Só uma despesa pode ser custo fixo.");
        if (valorPlanejado == null || valorPlanejado.signum() <= 0)
            throw new BusinessRuleException("Informe o valor por mês do custo fixo.");
    }

    private void validarTipoEPlanejado(TipoCategoria tipo, BigDecimal valorPlanejado) {
        if (tipo == null) throw new BusinessRuleException("Escolha o tipo da categoria.");
        if (tipo == TipoCategoria.SALDO_LIVRE)
            throw new BusinessRuleException("O Saldo livre é criado sozinho quando sobra dinheiro numa distribuição.");
        if (valorPlanejado != null && (valorPlanejado.signum() < 0 || valorPlanejado.stripTrailingZeros().scale() > 2))
            throw new BusinessRuleException("O valor planejado deve ser positivo e ter no máximo duas casas decimais.");
    }

    @Transactional
    public CategoriaPadrao atualizarNome(Integer id, String novoNome) {
        if (novoNome == null || novoNome.isBlank()) throw new BusinessRuleException("O nome da categoria é obrigatório.");
        if (novoNome.trim().length() > 80) throw new BusinessRuleException("O nome da categoria deve ter no máximo 80 caracteres.");
        CategoriaPadrao categoria = buscarCategoriaPorId(id);
        recusarSaldoLivre(categoria);
        if (categoria.getMetaConcluidaEm() != null)
            throw new BusinessRuleException("Uma categoria com meta concluída não pode ser alterada.");
        categoria.setNome(novoNome.trim());
        if (categoria.getCofre() != null) categoria.getCofre().setNome(novoNome.trim());
        return categoriaRepository.save(categoria);
    }

    @Transactional
    public CategoriaPadrao definirMeta(Integer categoriaId, BigDecimal valorMeta, LocalDate prazoMeta) {
        if (prazoMeta != null && prazoMeta.isBefore(LocalDate.now()))
            throw new BusinessRuleException("O prazo da meta não pode estar no passado.");
        CategoriaPadrao categoria = definirMeta(categoriaId, valorMeta);
        categoria.setPrazoMeta(prazoMeta);
        return categoriaRepository.save(categoria);
    }

    @Transactional
    public CategoriaPadrao definirMeta(Integer categoriaId, BigDecimal valorMeta) {
        if (valorMeta == null || valorMeta.compareTo(BigDecimal.ZERO) <= 0)
            throw new BusinessRuleException("O valor da meta deve ser maior que zero.");
        if (valorMeta.stripTrailingZeros().scale() > 2)
            throw new BusinessRuleException("O valor da meta deve ter no máximo duas casas decimais.");
        CategoriaPadrao categoria = buscarCategoriaPorId(categoriaId);
        recusarSaldoLivre(categoria);
        if (categoria.getMetaAtingidaEm() != null)
            throw new BusinessRuleException("A meta já foi atingida; não é possível alterar seu valor-alvo.");
        categoria.setValorMeta(valorMeta);
        BigDecimal saldo = categoria.getCofre() == null || categoria.getCofre().getSaldoAtual() == null
                ? BigDecimal.ZERO : categoria.getCofre().getSaldoAtual();
        if (saldo.compareTo(valorMeta) >= 0 && categoria.getMetaAtingidaEm() == null)
            categoria.setMetaAtingidaEm(LocalDateTime.now());
        return categoriaRepository.save(categoria);
    }

    // Exclusão simples: só funciona sem saldo. Se houver saldo, será exigido um destino.
    @Transactional
    public void excluirCategoria(Integer categoriaId) {
        excluirCategoria(categoriaId, null);
    }

    // Se houver saldo, o usuário precisa escolher outra categoria para receber a transferência integral.
    @Transactional
    public void excluirCategoria(Integer categoriaId, Integer categoriaDestinoId) {
        CategoriaPadrao categoria = buscarCategoriaPorId(categoriaId);
        recusarSaldoLivre(categoria);
        Cofre cofre = cofreRepository.findByCategoriaPadraoId(categoriaId).orElseThrow(() ->
                new ResourceNotFoundException("Cofre da categoria não encontrado."));
        rendimento.emDia(cofre);
        BigDecimal saldo = cofre.getSaldoAtual() == null ? BigDecimal.ZERO : cofre.getSaldoAtual();

        if (saldo.compareTo(BigDecimal.ZERO) < 0)
            throw new BusinessRuleException("O Cofre apresenta um saldo inconsistente. A exclusão foi bloqueada.");

        if (saldo.compareTo(BigDecimal.ZERO) > 0) {
            if (categoriaDestinoId == null)
                throw new BusinessRuleException("A categoria possui R$ " + saldo + " no Cofre. Escolha uma categoria de destino para transferir o saldo antes da exclusão.");
            if (categoriaDestinoId.equals(categoriaId))
                throw new BusinessRuleException("A categoria de destino deve ser diferente da categoria que será excluída.");
            CategoriaPadrao destino = buscarCategoriaPorId(categoriaDestinoId);
            if (destino.getMetaConcluidaEm() != null)
                throw new BusinessRuleException("Não é possível transferir valores para uma categoria cuja meta já foi concluída.");
            Cofre cofreDestino = cofreRepository.findByCategoriaPadraoId(destino.getId()).orElseThrow(() ->
                    new ResourceNotFoundException("Cofre da categoria de destino não encontrado."));
            movimentacaoService.transferirSaldo(cofre.getId(), cofreDestino.getId(), saldo,
                    "Transferência por exclusão da categoria '" + categoria.getNome() + "' para '" + destino.getNome() + "'");
        }

        registrarHistoricoExclusao(categoria, cofre, MotivoExclusaoCategoria.EXCLUSAO_MANUAL);
        // O Cofre e suas movimentações permanecem como histórico; apenas perde o vínculo com a categoria atual.
        cofre.setCategoriaPadrao(null);
        cofreRepository.save(cofre);
        categoriaRepository.delete(categoria);
    }

    private void registrarHistoricoExclusao(CategoriaPadrao categoria, Cofre cofre, MotivoExclusaoCategoria motivo) {
        HistoricoCategoria historico = new HistoricoCategoria();
        historico.setCategoriaIdOriginal(categoria.getId());
        historico.setNome(categoria.getNome());
        historico.setValorMeta(categoria.getValorMeta());
        historico.setMetaAtingidaEm(categoria.getMetaAtingidaEm());
        historico.setMetaConcluidaEm(categoria.getMetaConcluidaEm());
        historico.setExcluidaEm(LocalDateTime.now());
        historico.setMotivoExclusao(motivo);
        historico.setCofre(cofre);
        historicoRepository.save(historico);
    }

    // Chamado diariamente pelo agendador. Só remove categorias com meta concluída há 1 mês e Cofre zerado.
    @Transactional
    public int excluirCategoriasConcluidasVencidas() {
        LocalDateTime limite = LocalDateTime.now().minusMonths(1);
        int excluidas = 0;
        for (CategoriaPadrao categoria : categoriaRepository.findAll()) {
            if (categoria.getMetaConcluidaEm() == null || categoria.getMetaConcluidaEm().isAfter(limite)) continue;
            Cofre cofre = cofreRepository.findByCategoriaPadraoId(categoria.getId()).orElse(null);
            if (cofre == null) continue;
            BigDecimal saldo = cofre.getSaldoAtual() == null ? BigDecimal.ZERO : cofre.getSaldoAtual();
            if (saldo.compareTo(BigDecimal.ZERO) != 0) continue;
            registrarHistoricoExclusao(categoria, cofre, MotivoExclusaoCategoria.META_CONCLUIDA);
            cofre.setCategoriaPadrao(null);
            cofreRepository.save(cofre);
            categoriaRepository.delete(categoria);
            excluidas++;
        }
        return excluidas;
    }
}
