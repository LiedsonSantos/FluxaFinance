package FluxaFinance.br.com.fluxaFinance.api.dto;

import FluxaFinance.br.com.fluxaFinance.categoria.enums.TipoCategoria;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Meta, prazo e valor já acumulado só são usados na criação; depois, a meta tem endpoint próprio. */
public record CategoriaRequest(
        @NotBlank(message = "O nome da categoria é obrigatório.")
        @Size(max = 80, message = "O nome deve ter no máximo 80 caracteres.") String nome,
        @NotNull(message = "Escolha o tipo da categoria.") TipoCategoria tipo,
        @DecimalMin(value = "0", message = "O valor planejado não pode ser negativo.")
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal valorPlanejado,
        Boolean custoFixo,
        @DecimalMin(value = "0.01", message = "A meta deve ser maior que zero.")
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal valorMeta,
        LocalDate prazoMeta,
        @DecimalMin(value = "0", message = "O valor já acumulado não pode ser negativo.")
        @Digits(integer = 17, fraction = 2, message = "Use no máximo duas casas decimais.") BigDecimal valorJaAcumulado) { }
