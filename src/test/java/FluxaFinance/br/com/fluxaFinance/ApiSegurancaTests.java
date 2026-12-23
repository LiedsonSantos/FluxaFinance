package FluxaFinance.br.com.fluxaFinance;

import FluxaFinance.br.com.fluxaFinance.usuario.repository.UsuarioRepository;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.YearMonth;
import java.util.regex.Pattern;

import static org.assertj.core.api.Assertions.assertThat;

/** Percorre a API real por HTTP, sem transação de teste: também pega falhas de commit e de carregamento tardio. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:fluxa-api;DB_CLOSE_DELAY=-1")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ApiSegurancaTests {
    private static final String CONTA = "{\"nome\":\"Teste\",\"email\":\"teste@exemplo.com\",\"senha\":\"uma-senha-longa\"}";
    private static String token;
    @Value("${local.server.port}") int porta;
    @Autowired UsuarioRepository usuarios;
    private final HttpClient http = HttpClient.newHttpClient();

    private HttpResponse<String> chamar(String metodo, String rota, String corpo, String... cabecalhos) throws Exception {
        var r = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + porta + rota)).header("Content-Type", "application/json")
                .method(metodo, corpo == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(corpo));
        if (cabecalhos.length > 0) r.headers(cabecalhos);
        return http.send(r.build(), HttpResponse.BodyHandlers.ofString());
    }
    private HttpResponse<String> logado(String metodo, String rota, String corpo) throws Exception {
        return chamar(metodo, rota, corpo, "Authorization", "Bearer " + token);
    }
    private static String campo(String json, String nome) {
        var m = Pattern.compile("\"" + nome + "\":\"?([^\",}]+)").matcher(json);
        assertThat(m.find()).as(nome + " em " + json).isTrue();
        return m.group(1);
    }

    @Test @Order(1)
    void semTokenNadaAbre() throws Exception {
        for (String rota : new String[]{"/api/categorias", "/api/cofres", "/api/cofres/taxa-cdi", "/api/distribuicoes", "/api/meses", "/api/planejamento/recomendacoes",
                "/api/atividade/acessos", "/api/atividade/avisos", "/api/relatorios/geral"})
            assertThat(chamar("GET", rota, null).statusCode()).as(rota).isEqualTo(401);
        assertThat(chamar("GET", "/api/categorias", null, "Authorization", "Bearer falso").statusCode()).isEqualTo(401);
        assertThat(chamar("GET", "/api/auth/status", null).body()).contains("\"contaCriada\":false", "\"teste\":true");
    }

    @Test @Order(2)
    void cadastroUnicoComChaveEHash() throws Exception {
        String rota = "/api/auth/registrar";
        assertThat(chamar("POST", rota, CONTA, "X-Setup-Key", "errada").statusCode()).isEqualTo(422);
        assertThat(chamar("POST", rota, CONTA.replace("uma-senha-longa", "curta"), "X-Setup-Key", "chave-de-teste").statusCode()).isEqualTo(400);
        var criado = chamar("POST", rota, CONTA, "X-Setup-Key", "chave-de-teste");
        assertThat(criado.statusCode()).isEqualTo(201);
        assertThat(criado.body()).doesNotContain("senha").doesNotContain("$2");
        assertThat(chamar("POST", rota, CONTA.replace("teste@", "outro@"), "X-Setup-Key", "chave-de-teste").statusCode()).isEqualTo(422);
        assertThat(usuarios.findAll()).hasSize(1).first().satisfies(u -> assertThat(u.getSenha()).startsWith("$2"));
    }

    @Test @Order(3)
    void login() throws Exception {
        assertThat(chamar("POST", "/api/auth/login", "{\"email\":\"teste@exemplo.com\",\"senha\":\"errada\"}").statusCode()).isEqualTo(401);
        var ok = chamar("POST", "/api/auth/login", "{\"email\":\"teste@exemplo.com\",\"senha\":\"uma-senha-longa\"}");
        assertThat(ok.statusCode()).isEqualTo(200);
        token = campo(ok.body(), "accessToken");
        // Só a entrada que deu certo fica registrada, e sem dados da conta.
        assertThat(logado("GET", "/api/atividade/acessos", null).body()).containsOnlyOnce("aparelho").doesNotContain("teste@");
        assertThat(logado("GET", "/api/relatorios/geral", null).statusCode()).isEqualTo(422);
        assertThat(logado("POST", "/api/atividade/avisos", "{\"titulo\":\"Cofre zerado\"}").statusCode()).isEqualTo(204);
        assertThat(logado("POST", "/api/atividade/avisos", "{\"titulo\":\"\"}").statusCode()).isEqualTo(400);
        assertThat(logado("GET", "/api/atividade/avisos", null).body()).contains("Cofre zerado");
    }

    @Test @Order(4)
    void fluxoCompletoPelaApi() throws Exception {
        var a = logado("POST", "/api/categorias", "{\"nome\":\"Mercado\",\"tipo\":\"DESPESA\",\"valorPlanejado\":300}");
        assertThat(a.statusCode()).as(a.body()).isEqualTo(201);
        var b = logado("POST", "/api/categorias", "{\"nome\":\"Viagem\",\"tipo\":\"OBJETIVO\",\"valorMeta\":1000,\"valorJaAcumulado\":50}");
        assertThat(campo(b.body(), "saldoCofre")).startsWith("50");
        String idA = campo(a.body(), "id"), idB = campo(b.body(), "id"), cofreA = campo(a.body(), "cofreId");
        var d = logado("POST", "/api/distribuicoes", "{\"valorDisponivel\":500,\"itens\":[{\"categoriaId\":" + idA + ",\"valorAtribuido\":300}]}");
        assertThat(d.statusCode()).as(d.body()).isEqualTo(201);
        String rota = "/api/distribuicoes/" + campo(d.body(), "id");
        var editada = logado("PUT", rota, "{\"valorDisponivel\":500,\"itens\":[{\"categoriaId\":" + idA + ",\"valorAtribuido\":200},{\"categoriaId\":" + idB + ",\"valorAtribuido\":100}]}");
        assertThat(editada.statusCode()).as(editada.body()).isEqualTo(200);
        assertThat(logado("GET", rota + "/versoes", null).body()).contains("EDICAO").contains("Mercado");

        // Falha no meio: o primeiro item é válido, o segundo não existe. Nada pode ficar gravado.
        var falha = logado("POST", "/api/distribuicoes", "{\"valorDisponivel\":50,\"itens\":[{\"categoriaId\":" + idA + ",\"valorAtribuido\":10},{\"categoriaId\":9999,\"valorAtribuido\":10}]}");
        assertThat(falha.statusCode()).isEqualTo(404);
        assertThat(campo(logado("GET", "/api/cofres/" + cofreA, null).body(), "saldoAtual")).isEqualTo("200.00");

        for (String r : new String[]{"/api/categorias", "/api/cofres", "/api/cofres/" + cofreA + "/movimentacoes", "/api/distribuicoes?mes=" + YearMonth.now(),
                "/api/meses", "/api/meses/" + YearMonth.now(), "/api/meses/acumulado", "/api/meses/dias", "/api/planejamento/recomendacoes",
                "/api/planejamento/projecoes/" + idB + "?contribuicao=50&meses=24", "/api/transferencias", "/api/historico/categorias"}) {
            var resposta = logado("GET", r, null);
            assertThat(resposta.statusCode()).as(r + " " + resposta.body()).isEqualTo(200);
        }
        // Sem taxa guardada, a resposta existe e vem vazia: a tela só deixa de estimar.
        var semTaxa = logado("GET", "/api/cofres/taxa-cdi", null);
        assertThat(semTaxa.statusCode()).isEqualTo(200);
        assertThat(semTaxa.body()).contains("\"valor\":null");
        assertThat(logado("POST", "/api/planejamento/proposta", "{\"valorDisponivel\":1000}").body()).contains("justificativa");
        var pdf = logado("GET", "/api/relatorios/geral", null);
        assertThat(pdf.statusCode()).isEqualTo(200);
        assertThat(pdf.body()).startsWith("%PDF-");
        assertThat(logado("DELETE", "/api/categorias/" + idA, null).statusCode()).isEqualTo(422);
        assertThat(logado("DELETE", "/api/categorias/" + idA, "{\"categoriaDestinoId\":" + idB + "}").statusCode()).isEqualTo(204);
        assertThat(logado("GET", "/api/historico/categorias", null).body()).contains("Mercado");
        assertThat(logado("POST", "/api/cofres/" + campo(b.body(), "cofreId") + "/zerar", null).statusCode()).isEqualTo(201);
    }

    @Test @Order(5)
    void errosNaoVazamDetalhes() throws Exception {
        for (String r : new String[]{"/api/categorias/abc", "/api/meses/xx", "/api/categorias/999"}) {
            var e = logado("GET", r, null);
            assertThat(e.statusCode()).as(r).isBetween(400, 404);
            assertThat(e.body()).doesNotContain("Exception").doesNotContain("springframework").doesNotContain("SELECT");
        }
    }
}
