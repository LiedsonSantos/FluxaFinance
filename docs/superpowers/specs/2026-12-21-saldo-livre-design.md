# Saldo livre

Quando uma distribuição não usa todo o valor informado, a sobra vai sozinha para a categoria **Saldo livre**: dinheiro que está no banco, sem lugar definido, para gastar com o que quiser.

## Regras
- Tipo próprio, `SALDO_LIVRE`. Nasce na primeira sobra; depois é sempre a mesma, e o saldo acumula entre os meses.
- A sobra é um item da distribuição, calculado no servidor ao confirmar e ao editar. Cancelar tira o valor do cofre. Se parte já foi gasta, a redução é bloqueada, como em qualquer cofre.
- O cofre aceita gasto, transferência e zeragem. A categoria não pode ser criada à mão, editada, excluída nem receber plano ou meta.
- Conta no total destinado do mês, com cor própria no Resumo, nos gráficos e no Histórico.
- Fica fora da sugestão de divisão e do gráfico do plano.
- O aviso de valor livre só aparece se ele cobre algo que falta no mês. Vale o que entrou no Saldo livre neste mês e ainda está lá, porque a ação é editar a distribuição (transferência entre cofres não conta como destinado no mês).

## Banco
As colunas de tipo são ENUM no H2 (e têm CHECK no PostgreSQL), e `ddl-auto=update` não as altera. Um ajuste na inicialização inclui o tipo novo, sem mexer nos dados.

## Caminhos considerados
- **Item calculado no servidor (escolhido):** reaproveita cofre, edição, versões e relatórios.
- Só na tela: outra entrada na API deixaria sobra sem cofre.
- Só trocar o rótulo "sem destino": não permitiria registrar gastos.
