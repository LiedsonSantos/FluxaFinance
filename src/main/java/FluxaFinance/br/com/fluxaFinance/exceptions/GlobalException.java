package FluxaFinance.br.com.fluxaFinance.exceptions;

import jakarta.persistence.OptimisticLockException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.MissingRequestHeaderException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.time.LocalDateTime;
import java.util.List;

@RestControllerAdvice
public class GlobalException {
    private static final Logger log = LoggerFactory.getLogger(GlobalException.class);
    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<StandardError> notFound(ResourceNotFoundException e, HttpServletRequest r) {
        return build(HttpStatus.NOT_FOUND, e.getMessage(), r, List.of());
    }
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<StandardError> forbidden(AccessDeniedException e, HttpServletRequest r) {
        return build(HttpStatus.FORBIDDEN, "Você não tem permissão para esta operação.", r, List.of());
    }
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<StandardError> authentication(AuthenticationException e, HttpServletRequest r) {
        return build(HttpStatus.UNAUTHORIZED, "Email ou senha inválidos.", r, List.of());
    }
    @ExceptionHandler(BusinessRuleException.class)
    public ResponseEntity<StandardError> business(BusinessRuleException e, HttpServletRequest r) {
        return build(HttpStatus.UNPROCESSABLE_ENTITY, e.getMessage(), r, List.of());
    }
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<StandardError> validation(MethodArgumentNotValidException e, HttpServletRequest r) {
        List<String> details = e.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getField() + ": " + error.getDefaultMessage()).distinct().toList();
        return build(HttpStatus.BAD_REQUEST, "Os dados enviados são inválidos.", r, details);
    }
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<StandardError> methodValidation(HandlerMethodValidationException e, HttpServletRequest r) {
        return build(HttpStatus.BAD_REQUEST, "Um ou mais parâmetros são inválidos.", r, List.of());
    }
    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<StandardError> constraint(ConstraintViolationException e, HttpServletRequest r) {
        return build(HttpStatus.BAD_REQUEST, "Um ou mais parâmetros são inválidos.", r, List.of());
    }
    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<StandardError> malformed(Exception e, HttpServletRequest r) {
        return build(HttpStatus.BAD_REQUEST, "A requisição contém dados inválidos ou em formato incorreto.", r, List.of());
    }
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<StandardError> missingParameter(MissingServletRequestParameterException e, HttpServletRequest r) {
        return build(HttpStatus.BAD_REQUEST, "Um parâmetro obrigatório não foi informado.", r, List.of());
    }
    @ExceptionHandler(MissingRequestHeaderException.class)
    public ResponseEntity<StandardError> missingHeader(MissingRequestHeaderException e, HttpServletRequest r) {
        return build(HttpStatus.BAD_REQUEST, "Um cabeçalho obrigatório não foi informado.", r, List.of());
    }
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<StandardError> methodNotAllowed(HttpRequestMethodNotSupportedException e, HttpServletRequest r) {
        return build(HttpStatus.METHOD_NOT_ALLOWED, "Método HTTP não permitido para este recurso.", r, List.of());
    }
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<StandardError> unsupportedMedia(HttpMediaTypeNotSupportedException e, HttpServletRequest r) {
        return build(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Formato de conteúdo não suportado.", r, List.of());
    }
    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    public ResponseEntity<StandardError> unacceptableMedia(HttpMediaTypeNotAcceptableException e, HttpServletRequest r) {
        return build(HttpStatus.NOT_ACCEPTABLE, "Formato de resposta não disponível.", r, List.of());
    }
    @ExceptionHandler({NoHandlerFoundException.class, NoResourceFoundException.class})
    public ResponseEntity<StandardError> routeNotFound(Exception e, HttpServletRequest r) {
        return build(HttpStatus.NOT_FOUND, "Endpoint não encontrado.", r, List.of());
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<StandardError> conflict(DataIntegrityViolationException e, HttpServletRequest r) {
        return build(HttpStatus.CONFLICT, "A operação conflita com os dados existentes.", r, List.of());
    }
    @ExceptionHandler({OptimisticLockException.class, org.springframework.dao.OptimisticLockingFailureException.class})
    public ResponseEntity<StandardError> concurrent(Exception e, HttpServletRequest r) {
        return build(HttpStatus.CONFLICT, "O registro foi alterado por outra operação. Atualize os dados e tente novamente.", r, List.of());
    }
    @ExceptionHandler(Exception.class)
    public ResponseEntity<StandardError> unexpected(Exception e, HttpServletRequest r) {
        // Registrar apenas no servidor; nunca devolver mensagem interna, SQL ou stack trace ao cliente.
        log.error("Falha inesperada ao processar {} {}", r.getMethod(), r.getRequestURI(), e);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Ocorreu um erro interno. Tente novamente mais tarde.", r, List.of());
    }
    private ResponseEntity<StandardError> build(HttpStatus status, String message, HttpServletRequest request, List<String> details) {
        StandardError error = new StandardError(LocalDateTime.now(), status.value(), status.getReasonPhrase(), message,
                request.getRequestURI(), details);
        return ResponseEntity.status(status).body(error);
    }
}
