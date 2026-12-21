package FluxaFinance.br.com.fluxaFinance.cofre.service;

import FluxaFinance.br.com.fluxaFinance.cofre.enums.OrigemMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.Cofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.MovimentacaoCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.domain.TransferenciaCofre;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.TransferenciaCofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.enums.TipoMovimentacao;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.CofreRepository;
import FluxaFinance.br.com.fluxaFinance.cofre.repository.MovimentacaoCofreRepository;
import FluxaFinance.br.com.fluxaFinance.exceptions.BusinessRuleException;
import FluxaFinance.br.com.fluxaFinance.exceptions.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class MovimentacaoCofreService {
    private final CofreRepository cofreRepository;
    private final MovimentacaoCofreRepository movimentacaoRepository;
    private final TransferenciaCofreRepository transferenciaRepository;
    private final RendimentoService rendimento;

    public MovimentacaoCofreService(CofreRepository cofreRepository, MovimentacaoCofreRepository movimentacaoRepository,
                                   TransferenciaCofreRepository transferenciaRepository, RendimentoService rendimento) {
        this.cofreRepository = cofreRepository;
        this.movimentacaoRepository = movimentacaoRepository;
        this.transferenciaRepository = transferenciaRepository;
        this.rendimento = rendimento;
    }

    /**
     * O maior saldo de cada cofre desde a última vez em que ficou vazio: é o "cheio" do vaso na tela.
     * Corrigir ou desfazer uma distribuição não é gasto, então também reduz essa referência.
     */
    @Transactional(readOnly = true)
    public Map<Integer, BigDecimal> maioresSaldos(Collection<Integer> cofreIds) {
        Map<Integer, BigDecimal> saldos = new HashMap<>(), maiores = new HashMap<>();
        if (cofreIds.isEmpty()) return maiores;
        for (MovimentacaoCofre m : movimentacaoRepository.findAllByCofreIdInOrderById(cofreIds)) {
            Integer id = m.getCofre().getId();
            boolean entrada = m.getTipo() == TipoMovimentacao.ENTRADA;
            BigDecimal saldo = saldos.merge(id, entrada ? m.getValor() : m.getValor().negate(), BigDecimal::add);
            BigDecimal maior = maiores.getOrDefault(id, BigDecimal.ZERO);
            if (!entrada && m.getOrigem() == OrigemMovimentacao.AJUSTE_DISTRIBUICAO) maior = maior.subtract(m.getValor());
            maiores.put(id, saldo.signum() == 0 ? BigDecimal.ZERO : maior.max(saldo));
        }
        return maiores;
    }

    @Transactional
    public MovimentacaoCofre registrarEntrada(Integer cofreId, BigDecimal valor, String descricao) {
        return registrarMovimentacao(cofreId, valor, descricao, TipoMovimentacao.ENTRADA, OrigemMovimentacao.MANUAL, null);
    }

    // Entrada automática criada ao confirmar uma distribuição (RF-07B).
    @Transactional
    public MovimentacaoCofre registrarEntradaDistribuicao(Integer cofreId, BigDecimal valor, Integer distribuicaoId) {
        return registrarMovimentacao(cofreId, valor, "Entrada automática pela distribuição #" + distribuicaoId,
                TipoMovimentacao.ENTRADA, OrigemMovimentacao.DISTRIBUICAO, distribuicaoId);
    }

    // Corrige o Cofre quando uma distribuição é editada ou cancelada. A diferença pode ser positiva ou negativa.
    // Não é um gasto: por isso nunca conclui uma meta, mesmo que o saldo volte a zero.
    @Transactional
    public MovimentacaoCofre ajustarPorDistribuicao(Integer cofreId, BigDecimal diferenca, Integer distribuicaoId,
                                                    LocalDateTime distribuidoEm) {
        TipoMovimentacao tipo = diferenca.signum() > 0 ? TipoMovimentacao.ENTRADA : TipoMovimentacao.RETIRADA;
        Cofre cofre = cofreRepository.findById(cofreId).orElseThrow(() ->
                new ResourceNotFoundException("Cofre não encontrado. ID: " + cofreId));
        rendimento.emDia(cofre);
        if (tipo == TipoMovimentacao.RETIRADA && cofre.getSaldoAtual().add(diferenca).signum() < 0)
            throw new BusinessRuleException("O cofre '" + cofre.getNome() + "' não tem saldo para essa redução: parte do valor já foi retirada ou transferida.");
        MovimentacaoCofre ajuste = registrarMovimentacao(cofreId, diferenca.abs(), "Ajuste da distribuição #" + distribuicaoId,
                tipo, OrigemMovimentacao.AJUSTE_DISTRIBUICAO, distribuicaoId);
        // Se a meta só tinha sido atingida por causa do valor corrigido, ela volta a ficar em andamento.
        var categoria = cofre.getCategoriaPadrao();
        if (tipo == TipoMovimentacao.RETIRADA && categoria != null && categoria.getMetaAtingidaEm() != null
                && categoria.getMetaConcluidaEm() == null && !categoria.getMetaAtingidaEm().isBefore(distribuidoEm)
                && cofre.getSaldoAtual().compareTo(categoria.getValorMeta()) < 0)
            categoria.setMetaAtingidaEm(null);
        return ajuste;
    }

    @Transactional
    public MovimentacaoCofre registrarRetirada(Integer cofreId, BigDecimal valor, String descricao) {
        return registrarMovimentacao(cofreId, valor, descricao, TipoMovimentacao.RETIRADA, OrigemMovimentacao.MANUAL, null);
    }

    private MovimentacaoCofre registrarMovimentacao(Integer cofreId, BigDecimal valor, String descricao, TipoMovimentacao tipo,
                                                    OrigemMovimentacao origem, Integer distribuicaoId) {
        if (cofreId == null || cofreId <= 0)
            throw new BusinessRuleException("Informe um Cofre válido.");
        if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0)
            throw new BusinessRuleException("O valor da movimentação deve ser maior que zero.");
        if (valor.stripTrailingZeros().scale() > 2)
            throw new BusinessRuleException("O valor deve ter no máximo duas casas decimais.");
        if (descricao != null && descricao.length() > 250)
            throw new BusinessRuleException("A descrição deve ter no máximo 250 caracteres.");
        Cofre cofre = cofreRepository.findById(cofreId).orElseThrow(() ->
                new ResourceNotFoundException("Cofre não encontrado. ID: " + cofreId));
        rendimento.emDia(cofre);
        BigDecimal saldo = cofre.getSaldoAtual() == null ? BigDecimal.ZERO : cofre.getSaldoAtual();
        if (tipo == TipoMovimentacao.ENTRADA && cofre.getCategoriaPadrao() != null
                && cofre.getCategoriaPadrao().getMetaConcluidaEm() != null)
            throw new BusinessRuleException("Não é possível adicionar valores a uma categoria cuja meta já foi concluída.");

        if (tipo == TipoMovimentacao.RETIRADA && saldo.compareTo(valor) < 0)
            throw new BusinessRuleException("Saldo insuficiente para realizar a retirada.");

        BigDecimal novoSaldo = tipo == TipoMovimentacao.ENTRADA ? saldo.add(valor) : saldo.subtract(valor);
        cofre.setSaldoAtual(novoSaldo);

        if (tipo == TipoMovimentacao.ENTRADA && cofre.getCategoriaPadrao() != null) {
            var categoria = cofre.getCategoriaPadrao();
            if (categoria.getValorMeta() != null && novoSaldo.compareTo(categoria.getValorMeta()) >= 0
                    && categoria.getMetaAtingidaEm() == null) {
                categoria.setMetaAtingidaEm(LocalDateTime.now());
            }
        }
        if (origem == OrigemMovimentacao.MANUAL && novoSaldo.compareTo(BigDecimal.ZERO) == 0 && cofre.getCategoriaPadrao() != null) {
            var categoria = cofre.getCategoriaPadrao();
            if (categoria.getMetaAtingidaEm() != null && categoria.getMetaConcluidaEm() == null) {
                categoria.setMetaConcluidaEm(LocalDateTime.now());
            }
        }
        cofreRepository.save(cofre);
        rendimento.movimentou(cofre, novoSaldo.subtract(saldo), origem == OrigemMovimentacao.AJUSTE_DISTRIBUICAO);

        MovimentacaoCofre movimentacao = new MovimentacaoCofre();
        movimentacao.setValor(valor);
        movimentacao.setTipo(tipo);
        movimentacao.setOrigem(origem);
        movimentacao.setDistribuicaoId(distribuicaoId);
        movimentacao.setDescricao(descricao == null ? "" : descricao.trim());
        movimentacao.setDataHora(LocalDateTime.now());
        movimentacao.setCofre(cofre);
        return movimentacaoRepository.save(movimentacao);
    }

    @Transactional(readOnly = true)
    public List<MovimentacaoCofre> listarMovimentacoes(Integer cofreId) {
        if (cofreId == null || cofreId <= 0) throw new BusinessRuleException("Informe um Cofre válido.");
        if (!cofreRepository.existsById(cofreId))
            throw new ResourceNotFoundException("Cofre não encontrado. ID: " + cofreId);
        return movimentacaoRepository.findAllByCofreIdOrderByDataHoraDesc(cofreId);
    }

    @Transactional(readOnly = true)
    public MovimentacaoCofre buscarMovimentacaoPorId(Integer id) {
        if (id == null || id <= 0) throw new BusinessRuleException("Informe uma movimentação válida.");
        return movimentacaoRepository.findById(id).orElseThrow(() ->
                new ResourceNotFoundException("Movimentação não encontrada. ID: " + id));
    }

    // Uma transferência é um único evento, representado por duas movimentações vinculadas.
    @Transactional
    public TransferenciaCofre transferirSaldo(Integer cofreOrigemId, Integer cofreDestinoId, BigDecimal valor, String descricao) {
        if (cofreOrigemId == null || cofreDestinoId == null || cofreOrigemId.equals(cofreDestinoId))
            throw new BusinessRuleException("Informe dois Cofres diferentes para a transferência.");
        if (valor == null || valor.compareTo(BigDecimal.ZERO) <= 0)
            throw new BusinessRuleException("O valor da transferência deve ser maior que zero.");
        if (valor.stripTrailingZeros().scale() > 2)
            throw new BusinessRuleException("O valor da transferência deve ter no máximo duas casas decimais.");
        if (descricao != null && descricao.length() > 250)
            throw new BusinessRuleException("A descrição deve ter no máximo 250 caracteres.");

        Cofre origem = cofreRepository.findById(cofreOrigemId).orElseThrow(() ->
                new ResourceNotFoundException("Cofre de origem não encontrado. ID: " + cofreOrigemId));
        Cofre destino = cofreRepository.findById(cofreDestinoId).orElseThrow(() ->
                new ResourceNotFoundException("Cofre de destino não encontrado. ID: " + cofreDestinoId));
        if (origem.getCategoriaPadrao() == null || destino.getCategoriaPadrao() == null)
            throw new BusinessRuleException("A transferência exige Cofres vinculados a categorias ativas.");
        if (origem.getCategoriaPadrao().getMetaConcluidaEm() != null)
            throw new BusinessRuleException("Não é possível transferir valores de uma categoria com meta concluída.");
        if (destino.getCategoriaPadrao().getMetaConcluidaEm() != null)
            throw new BusinessRuleException("O Cofre de destino pertence a uma categoria com meta concluída.");

        rendimento.emDia(origem);
        rendimento.emDia(destino);
        BigDecimal saldoOrigem = origem.getSaldoAtual() == null ? BigDecimal.ZERO : origem.getSaldoAtual();
        BigDecimal saldoDestino = destino.getSaldoAtual() == null ? BigDecimal.ZERO : destino.getSaldoAtual();
        if (saldoOrigem.compareTo(BigDecimal.ZERO) < 0 || saldoDestino.compareTo(BigDecimal.ZERO) < 0)
            throw new BusinessRuleException("Um dos Cofres apresenta saldo inconsistente. A transferência foi bloqueada.");
        if (saldoOrigem.compareTo(valor) < 0)
            throw new BusinessRuleException("Saldo insuficiente no Cofre de origem.");

        TransferenciaCofre transferencia = new TransferenciaCofre();
        transferencia.setCofreOrigem(origem);
        transferencia.setCofreDestino(destino);
        transferencia.setValor(valor);
        transferencia.setDescricao(descricao == null ? "Transferência entre Cofres" : descricao.trim());
        transferencia.setDataHora(LocalDateTime.now());
        transferencia = transferenciaRepository.save(transferencia);

        origem.setSaldoAtual(saldoOrigem.subtract(valor));
        BigDecimal novoSaldoDestino = saldoDestino.add(valor);
        destino.setSaldoAtual(novoSaldoDestino);
        if (destino.getCategoriaPadrao() != null) {
            var categoriaDestino = destino.getCategoriaPadrao();
            if (categoriaDestino.getValorMeta() != null
                    && novoSaldoDestino.compareTo(categoriaDestino.getValorMeta()) >= 0
                    && categoriaDestino.getMetaAtingidaEm() == null) {
                categoriaDestino.setMetaAtingidaEm(LocalDateTime.now());
            }
        }
        cofreRepository.save(origem);
        cofreRepository.save(destino);
        rendimento.movimentou(origem, valor.negate(), false);
        rendimento.movimentou(destino, valor, false);

        MovimentacaoCofre retirada = new MovimentacaoCofre();
        retirada.setCofre(origem);
        retirada.setValor(valor);
        retirada.setOrigem(OrigemMovimentacao.TRANSFERENCIA);
        retirada.setTipo(TipoMovimentacao.RETIRADA);
        retirada.setDescricao("Transferência #" + transferencia.getId() + " — saída para " + destino.getNome());
        retirada.setDataHora(transferencia.getDataHora());
        retirada.setTransferencia(transferencia);
        movimentacaoRepository.save(retirada);

        MovimentacaoCofre entrada = new MovimentacaoCofre();
        entrada.setCofre(destino);
        entrada.setValor(valor);
        entrada.setOrigem(OrigemMovimentacao.TRANSFERENCIA);
        entrada.setTipo(TipoMovimentacao.ENTRADA);
        entrada.setDescricao("Transferência #" + transferencia.getId() + " — entrada de " + origem.getNome());
        entrada.setDataHora(transferencia.getDataHora());
        entrada.setTransferencia(transferencia);
        movimentacaoRepository.save(entrada);
        return transferencia;
    }

    @Transactional(readOnly = true)
    public TransferenciaCofre buscarTransferencia(Integer id) {
        if (id == null || id <= 0) throw new BusinessRuleException("Informe uma transferência válida.");
        return transferenciaRepository.findById(id).orElseThrow(() ->
                new ResourceNotFoundException("Transferência não encontrada. ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<TransferenciaCofre> listarTransferencias() {
        return transferenciaRepository.findAll();
    }

    // A zeragem é uma retirada integral, mantendo o registro histórico.
    @Transactional
    public MovimentacaoCofre zerarCofre(Integer cofreId, String descricao) {
        if (cofreId == null || cofreId <= 0) throw new BusinessRuleException("Informe um Cofre válido.");
        Cofre cofre = cofreRepository.findById(cofreId).orElseThrow(() ->
                new ResourceNotFoundException("Cofre não encontrado. ID: " + cofreId));
        rendimento.emDia(cofre);
        BigDecimal saldo = cofre.getSaldoAtual() == null ? BigDecimal.ZERO : cofre.getSaldoAtual();
        if (saldo.compareTo(BigDecimal.ZERO) <= 0)
            throw new BusinessRuleException("O cofre já está zerado.");
        return registrarMovimentacao(cofreId, saldo, descricao == null || descricao.isBlank() ? "Zeragem voluntária do cofre" : descricao, TipoMovimentacao.RETIRADA, OrigemMovimentacao.MANUAL, null);
    }
}
