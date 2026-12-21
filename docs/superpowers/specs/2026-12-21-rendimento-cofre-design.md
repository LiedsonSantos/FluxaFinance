# Rendimento do cofre

O cofre do Fluxa espelha o cofrinho do banco (PicPay, até 102% do CDI). Lá o dinheiro rende; aqui o saldo ficava parado. O cofre passa a render sozinho, para os dois mostrarem quase o mesmo valor.

## Regras
- Cada cofre tem um percentual do CDI, de 0 a 200. Zero ou vazio não rende. Cofre novo começa em 102%.
- O Saldo livre nunca rende: é dinheiro na conta, fora dos cofrinhos, para gastar a qualquer momento. Não tem percentual, Rendimento nem Corrigir saldo. O que sai dele para um cofre começa a render lá, como depósito novo.
- Os outros cofres que já existem entram com 102% e começam a render no dia em que a função for ligada, sem rendimento retroativo. O saldo desse dia conta como um depósito único. A diferença anterior se resolve com Corrigir saldo.
- Rende só em dia útil, com a taxa diária publicada pelo Banco Central (série 12). O depósito começa a render no dia útil seguinte.
- O valor somado é líquido de IR, pela idade de cada depósito: 22,5% até 180 dias, 20% até 360, 17,5% até 720 e 15% depois. A saída usa primeiro o depósito mais antigo. O IOF dos primeiros 30 dias não é calculado.
- A conta usa precisão decimal inteira e só arredonda o saldo em centavos, para não acumular erro.
- O rendimento aumenta o saldo e conta para a meta. Não conta como destinado, distribuído nem guardado por fora (PRD, 13A). Não é previsão: só entra taxa já publicada.
- Cada dia útil é aplicado uma única vez por cofre. Cofre zerado não rende.
- Transferência é saída em um cofre e depósito novo no outro.

## Quando calcula
Ao abrir o Fluxa, uma vez por dia e antes de qualquer operação no cofre, aplica todos os dias úteis que faltam. As taxas ficam guardadas no banco. Sem internet, tudo funciona com o último saldo e o que falta entra depois. A consulta envia só o período, nenhum dado do usuário. O ambiente de teste não acessa a rede.

## Corrigir saldo
O usuário digita o saldo que o banco mostra, e a diferença vira um ajuste do rendimento.
- Maior: soma a diferença.
- Menor: reduz, até o limite do que já rendeu naquele cofre. Além disso, não salva e oferece Registrar gasto, porque falta lançar uma saída.

## Tela
- Menu do cofre, menos no Saldo livre: Corrigir saldo e Rendimento (campo "% do CDI").
- Abaixo do saldo: "102% do CDI". Cofre que não rende não mostra nada.
- Movimentações: uma linha por mês, "Rendimento + R$ 8,40". No banco ficam os dias.
- Histórico e relatório trimestral: rendimento em separado, para o total fechar com o saldo.

## Banco
Origem de movimentação nova, `RENDIMENTO`. Como em `AjusteTiposNoBanco`, um ajuste na inicialização inclui o valor no ENUM do H2 e no CHECK do PostgreSQL, sem mexer nos dados. Antes da primeira execução, copiar `dados/fluxa.mv.db`.

## PRD
Incluir a regra como seção nova e esclarecer o RF-30: registrar rendimento já ocorrido, com taxa pública, não é prometer rendimento. Conexão com banco continua fora do escopo.

## Limites
O valor é muito próximo, não garantido até o centavo: arredondamento, IOF e data do depósito podem divergir. O PicPay diz "até" 102%; se pagar menos em algum cofrinho, o percentual dele é alterado no Fluxa.

## Testes
Taxa e IR conferidos com valores calculados à mão, mudança de faixa do IR, dia não útil, vários dias sem abrir, dia repetido, falha de rede, saída parcial, transferência, zeragem, meta alcançada por rendimento, ajuste para cima e para baixo, destinado do mês sem mudança e Saldo livre sem rendimento.

## Caminhos considerados
- **CDI automático com acerto manual (escolhido):** fica próximo sozinho, e o acerto corrige o resto.
- Só acerto manual: exato no dia, mas volta a divergir no dia seguinte.
- Conexão com o PicPay: seria idêntico, mas o PRD deixa fora do escopo.
