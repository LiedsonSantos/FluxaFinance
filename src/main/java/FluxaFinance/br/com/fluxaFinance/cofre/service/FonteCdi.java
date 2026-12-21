package FluxaFinance.br.com.fluxaFinance.cofre.service;

import FluxaFinance.br.com.fluxaFinance.cofre.domain.TaxaCdi;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Arrays;
import java.util.List;

/** Taxas públicas do Banco Central. A consulta leva só o período, nenhum dado do usuário. */
@Component
public class FonteCdi {
    private static final DateTimeFormatter DIA = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final String ENDERECO = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados?formato=json&dataInicial={de}&dataFinal={ate}";
    private record Linha(String data, String valor) { }

    private final RestClient cliente;

    public FonteCdi() {
        var rede = new JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        rede.setReadTimeout(Duration.ofSeconds(10));
        cliente = RestClient.builder().requestFactory(rede).build();
    }

    public List<TaxaCdi> buscar(LocalDate de, LocalDate ate) {
        try {
            Linha[] linhas = cliente.get().uri(ENDERECO, de.format(DIA), ate.format(DIA)).retrieve().body(Linha[].class);
            return linhas == null ? List.of() : Arrays.stream(linhas).map(l -> new TaxaCdi(LocalDate.parse(l.data(), DIA), new BigDecimal(l.valor()))).toList();
        } catch (HttpClientErrorException.NotFound e) {
            // É como o Banco Central responde quando não houve dia útil no período.
            return List.of();
        }
    }
}
