# Inicia o FluxaFinance. Com -Celular, aceita também outros aparelhos da mesma rede. Com -Teste, usa um banco só na memória, em outra porta. Na primeira vez, cria as chaves em .env.local (fora do Git) e compila o programa.
param([switch]$SemNavegador, [switch]$Celular, [switch]$Teste)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$endereco = if ($Teste) { 'http://127.0.0.1:8081' } else { 'http://127.0.0.1:8080' }

function Get-ContaCriada {
    try { (Invoke-RestMethod "$endereco/api/auth/status" -TimeoutSec 2).contaCriada } catch { $null }
}

# Endereços deste computador que um celular na mesma rede consegue abrir.
function Show-EnderecoCelular {
    Write-Host "`nNo celular, ligado na mesma rede, abra um destes endereços:"
    Get-NetIPAddress -AddressFamily IPv4 -AddressState Preferred |
        Where-Object IPAddress -match '^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)' |
        ForEach-Object {
            $rede = if ($_.IPAddress -eq '192.168.137.1') { 'hotspot deste computador' } else { $_.InterfaceAlias }
            Write-Host "  http://$($_.IPAddress):$(([uri]$endereco).Port)   ($rede)"
        }
    Write-Host 'Use só em rede de confiança: a conexão não é criptografada.'
}

# Compila quando ainda não há programa pronto ou quando o código mudou desde a última compilação.
# A marca guarda uma assinatura de cada arquivo (nome, tamanho e data): assim um arquivo apagado, renomeado ou trazido de volta com data antiga também conta como mudança.
$marca = 'target\.compilado'
$fontes = @(Get-ChildItem src\main\java, src\main\resources\relatorio, frontend\src, frontend\public -Recurse -File) +
    @(Get-Item pom.xml, src\main\resources\application.properties, frontend\index.html, frontend\package.json, frontend\vite.config.ts)
$lista = ($fontes | Sort-Object FullName | ForEach-Object { "$($_.FullName)|$($_.Length)|$($_.LastWriteTimeUtc.Ticks)" }) -join "`n"
$assinatura = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::UTF8.GetBytes($lista)))
$compilado = (Test-Path $marca) -and "$(Get-Content $marca -Raw -ErrorAction SilentlyContinue)".Trim() -eq $assinatura

if ($null -ne (Get-ContaCriada)) {
    # Já aberto numa janela antiga: mostrar essa seria mostrar a versão de antes da mudança.
    if (-not $compilado) {
        Write-Host 'O FluxaFinance já está aberto, mas numa versão anterior do código. Feche a janela preta dele e abra este arquivo de novo para ver a versão nova.'
        exit 1
    }
    if ($Celular) {
        $escuta = Get-NetTCPConnection -LocalPort ([uri]$endereco).Port -State Listen
        if (-not ($escuta | Where-Object LocalAddress -ne '127.0.0.1')) {
            Write-Host 'O FluxaFinance já está aberto, mas só para este computador. Feche a outra janela preta e abra este arquivo de novo.'
            exit 1
        }
        Show-EnderecoCelular
    }
    Write-Host "O FluxaFinance já está aberto em $endereco"
    if (-not $SemNavegador) { Start-Process $endereco }
    exit 0
}

if (-not $Teste -and -not (Test-Path .env.local)) {
    $gerador = [Security.Cryptography.RandomNumberGenerator]::Create()
    $linhas = foreach ($nome in 'FLUXA_JWT_SECRET', 'FLUXA_BOOTSTRAP_KEY') {
        $bytes = New-Object byte[] 32
        $gerador.GetBytes($bytes)
        "$nome=$([Convert]::ToBase64String($bytes))"
    }
    [IO.File]::WriteAllLines("$PSScriptRoot\.env.local", $linhas)
}
# Variáveis já definidas no computador têm preferência sobre o arquivo.
foreach ($linha in $(if (-not $Teste) { Get-Content .env.local })) {
    $nome, $valor = $linha -split '=', 2
    if ($nome -like 'FLUXA_*' -and -not [Environment]::GetEnvironmentVariable($nome)) {
        [Environment]::SetEnvironmentVariable($nome, $valor)
    }
}

# O teste não usa nada do .env.local: banco em application-teste.properties e uma chave de sessão nova a cada vez.
if ($Teste) {
    $bytes = New-Object byte[] 32
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $env:FLUXA_JWT_SECRET = [Convert]::ToBase64String($bytes)
}

if ($Celular) { $env:FLUXA_ENDERECO = '0.0.0.0' }

$programa = Get-ChildItem target\*.jar -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $programa -or -not $compilado) {
    foreach ($comando in 'java', 'npm.cmd') {
        if (-not (Get-Command $comando -ErrorAction SilentlyContinue)) { throw "Falta instalar: $comando (são necessários Java 25 e Node.js 22)." }
    }
    # Aberto (o normal ou o de teste), o programa não pode ser substituído.
    if ($programa) {
        try { [IO.File]::Open($programa.FullName, 'Open', 'ReadWrite', 'None').Close() }
        catch { throw 'O código mudou e o programa precisa ser compilado de novo. Feche a outra janela do FluxaFinance e tente outra vez.' }
    }
    Write-Host 'Compilando o FluxaFinance. Isso acontece na primeira vez e quando o código muda.'
    $instalado = Get-Item frontend\node_modules\.package-lock.json -Force -ErrorAction SilentlyContinue
    if (-not $instalado -or (Get-Item frontend\package-lock.json).LastWriteTime -gt $instalado.LastWriteTime) {
        & npm.cmd --prefix frontend ci --ignore-scripts --no-fund
        if ($LASTEXITCODE) { throw 'Não foi possível instalar as dependências da interface.' }
    }
    & npm.cmd --prefix frontend run build
    if ($LASTEXITCODE) { throw 'A interface não compilou.' }
    # Sem isto, as interfaces antigas ficam acumuladas dentro do programa.
    Remove-Item target\classes\static -Recurse -Force -ErrorAction SilentlyContinue
    & .\mvnw.cmd -q package -DskipTests
    if ($LASTEXITCODE) { throw 'O programa não compilou.' }
    $programa = Get-ChildItem target\*.jar | Select-Object -First 1
    # A assinatura é a de antes de compilar: o que mudar durante a compilação faz compilar de novo na próxima vez.
    Set-Content $marca $assinatura -Encoding ascii
}

$argumentos = @('-jar', "`"$($programa.FullName)`"")
if ($Teste) { $argumentos += '--spring.profiles.active=teste' }
$processo = Start-Process java -ArgumentList $argumentos -NoNewWindow -PassThru
try {
    while ($null -eq ($conta = Get-ContaCriada)) {
        if ($processo.HasExited) { throw 'O FluxaFinance não abriu. A causa está nas mensagens acima.' }
        Start-Sleep -Milliseconds 500
    }
    Write-Host "`nFluxa aberto em $endereco. Feche esta janela para encerrar."
    if ($Celular) { Show-EnderecoCelular }
    if ($Teste) { Write-Host 'AMBIENTE DE TESTE: tudo o que você fizer some quando esta janela fechar. Seus dados de verdade não são usados.' }
    elseif (-not $conta) { Write-Host "`nChave de instalação, para criar sua conta:`n$env:FLUXA_BOOTSTRAP_KEY`n" }
    if (-not $SemNavegador) { Start-Process $endereco }
    $processo.WaitForExit()
} finally {
    # Ao encerrar com Ctrl+C, o programa também recebe o aviso e fecha o banco; só é forçado se não terminar.
    if (-not $processo.HasExited -and -not $processo.WaitForExit(8000)) { $processo.Kill() }
}
