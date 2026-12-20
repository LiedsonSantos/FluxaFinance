# Planejar num cartão só

**Por quê:** planejar e ver na hora quanto pode sobrar seguindo o plano. Antes havia dois métodos (o gráfico de sobra e a simulação de uma categoria) que faziam quase a mesma coisa; o usuário pediu um só, com todas as categorias.

## O que faz
- Um número, uma frase, as barras e um controle de vidro por categoria, em dois grupos: **Gastos** (custos fixos só listados) e **Guardar** (objetivos e reservas).
- Sobra do mês = entrada média − custos fixos − despesas planejadas. As barras somam a sobra, dividida em guardado e livre.
- Períodos de 6 meses, 1 ano e 3 anos (em 3 anos, uma barra por trimestre).
- Objetivo com meta mostra quando ela fecha e se passa do prazo; os demais, o saldo no fim do período.
- Entrada média: os 3 meses anteriores com registro; sem nenhum, o mês atual.
- Categoria sem plano usa a média dos 3 meses anteriores com distribuição e mostra "Média recente". Plano zero é zero.
- Avisa quando o que se quer guardar não cabe na sobra e quando sai mais do que entra.
- "Salvar" e "Desfazer" só aparecem quando algo mudou.

## Fora do escopo
Rendimento de investimentos. Custos fixos e valores com centavos se ajustam nos Cofres.

## Decisões
- O plano salvo ocupa dois terços da altura do gráfico; uma escala que seguisse o rascunho deixaria as barras sempre iguais.
- Só interface: `lib/plano.ts` (contas), `telas/Plano.tsx` (cartão), `GraficoSobra` em `graficos.tsx`; salvar usa o `PUT /categorias/{id}` existente.
- `GET /planejamento/projecoes` continua no servidor, sem uso pela interface.
