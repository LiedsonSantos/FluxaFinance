# Gráfico "Pode sobrar em 1 ano" (aba Planejar)

**Por quê:** planejar os gastos e ver na hora quanto pode sobrar seguindo o plano. A primeira versão (plano × destinado, por categoria) foi descartada pelo usuário por ser confusa.

## O que faz
- Um cartão de vidro no topo da aba: um número, uma frase, 12 barras e um controle de vidro por despesa.
- Sobra do mês = entrada média − custos fixos − despesas planejadas. Cada barra soma a sobra dos meses até ali.
- Entrada média: os 3 meses anteriores, só os que têm registro; sem nenhum, o mês atual.
- Se sair mais do que entra, mostra "Pode faltar", em vermelho.
- "Salvar" e "Desfazer" só aparecem quando algo mudou. Salvo, o valor vale também no Resumo e nos Cofres.

## Fora do escopo
- Rendimento de investimentos. Objetivos e reservas: são dinheiro guardado, não gasto, e continuam na simulação logo abaixo.
- Custos fixos e valores com centavos se ajustam nos Cofres.

## Decisões
- O plano salvo ocupa dois terços da altura do gráfico; uma escala que seguisse o rascunho deixaria as barras sempre iguais.
- Só interface: `lib/plano.ts` (contas), `telas/PlanoDoMes.tsx` (cartão), `GraficoSobra` em `graficos.tsx`; salvar usa o `PUT /categorias/{id}` existente.
