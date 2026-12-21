# Rendimento do cofre: plano

**Objetivo:** cofres rendem sozinhos pelo CDI, com acerto pelo saldo do banco.
**Desenho:** `docs/superpowers/specs/2026-12-21-rendimento-cofre-design.md`
**Arquitetura:** `DepositoCofre` guarda principal e ganho de cada depósito com 10 casas. `RendimentoService` aplica taxas guardadas e é chamado antes e depois de toda mudança de saldo. `AtualizacaoRendimento` busca as taxas ao abrir e a cada hora. Sem dependência nova.

## Atenção na revisão
- Zerar ou excluir com rendimento pendente não pode deixar centavos no cofre.
- Desfazer a distribuição de hoje não pode levar o rendimento antigo.
- Rendimento minúsculo (menos de 1 centavo por dia) não pode se perder.
- Banco Central fora do ar não pode impedir nada.
- Banco de dados antigo precisa aceitar a origem nova.

## Tarefas
- [x] 1. Servidor: entidades, `RendimentoService`, ligação com movimentações, testes de regra.
- [x] 2. Busca das taxas, inicialização e ajuste do ENUM, testes.
- [x] 3. API (`PUT /cofres/{id}/rendimento`, `POST /cofres/{id}/saldo-banco`), acumulado e PDF.
- [x] 4. Telas: Cofres, movimentações por mês e Histórico.
- [x] 5. PRD, suíte completa, execução em cópia do banco real.
