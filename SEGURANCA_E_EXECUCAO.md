# Segurança e execução local — FluxaFinance

## Abrir o FluxaFinance

São necessários Java 25 e Node.js 22. Dê dois cliques em `iniciar.cmd`.

Na primeira vez ele gera as chaves em `.env.local`, compila o programa, abre `http://127.0.0.1:8080` e mostra na janela a **chave de instalação** pedida na tela de criar conta. Fechar a janela encerra o FluxaFinance.

Para abrir também no celular, use `iniciar-celular.cmd`: a janela mostra o endereço. O celular precisa estar na mesma rede. A conexão não é criptografada; use só em rede de confiança.

## Testar sem gravar nada

Abra `iniciar-teste.cmd` e clique em **Entrar no teste**. O banco existe só na memória: começa com categorias de exemplo e some ao fechar a janela. Ele usa a porta 8081 e não lê o banco do `.env.local`, então pode ficar aberto junto com o FluxaFinance de verdade. A tela mostra "Teste: nada é salvo".

## Dados e cópia de segurança

Os dados ficam em `dados/fluxa.mv.db`. Para guardar uma cópia, feche o FluxaFinance e copie a pasta `dados`.

O endereço padrão do banco usa `WRITE_DELAY=0` e `REUSE_SPACE=FALSE`. Não remova: sem a primeira, uma queda de energia apagou operações já confirmadas nos testes; sem a segunda, fechar o programa à força fez o banco voltar a uma versão antiga.

Para usar PostgreSQL, acrescente ao `.env.local`: `FLUXA_DB_URL=jdbc:postgresql://localhost:5432/fluxa`, `FLUXA_DB_USER` e `FLUXA_DB_PASSWORD`.

## Chaves

Não coloque estes valores no `application.properties`, no Git ou em prints. O `.gitignore` já exclui `.env.local` e `dados/`.

- `FLUXA_JWT_SECRET`: chave de assinatura JWT em Base64, com pelo menos 32 bytes (256 bits).
- `FLUXA_BOOTSTRAP_KEY`: chave de instalação, usada uma única vez para autorizar o cadastro inicial.

Para rodar pelo IntelliJ, copie os dois valores de `.env.local` para **Run > Edit Configurations > Environment variables**.

## Desenvolvimento

- Testes das regras e da API: `mvnw.cmd test`.
- Testes da interface: `npm test` dentro de `frontend`.
- Interface com atualização imediata: com o FluxaFinance aberto, `npm run dev` dentro de `frontend` e abra `http://127.0.0.1:5173`.
- `frontend/src/components/liquid-glass` é uma cópia sem alterações de https://github.com/bilalgursen/liquid-glass (licença MIT, commit eb79ea7).

## Primeiro acesso pela API

1. Inicie a aplicação com as duas variáveis definidas.
2. Faça `POST /api/auth/registrar`, enviando `X-Setup-Key` com o valor de `FLUXA_BOOTSTRAP_KEY` e JSON com `nome`, `email` e `senha` (mínimo de 12 caracteres).
3. Faça `POST /api/auth/login` com `email` e `senha`.
4. A resposta contém `accessToken`, `tokenType` (`Bearer`) e `expiresInSeconds` (1800).
5. Envie `Authorization: Bearer <accessToken>` nos demais endpoints.

O cadastro inicial deixa de funcionar depois que a primeira conta é criada. A aplicação limita o banco a uma conta proprietária. A senha é armazenada com BCrypt; a senha original não é persistida nem devolvida.

## Cuidados

- Tokens expiram em 30 minutos; faça login novamente quando expirarem. Não existe refresh token nesta versão.
- Não envie JWT, chave de bootstrap ou senha em logs, commits, capturas de tela ou mensagens.
- Em hospedagem, use HTTPS obrigatório. Não publique a API em HTTP aberto.
- A primeira versão é de conta única. Não permita novos usuários nem transforme em multiusuário sem antes vincular todos os dados financeiros ao proprietário e filtrar todas as consultas por esse usuário.
- O cadastro inicial é protegido por uma chave de bootstrap, mas essa chave deve ser mantida em segredo e removida/rotacionada depois do primeiro cadastro.
- A autenticação não substitui testes de segurança, limitação de tentativas, backup, atualizações de dependências ou configuração segura do servidor.
