# Inicia o FluxaFinance. Na primeira vez, cria as chaves em .env.local (fora do Git) e compila o programa.
param([switch]$SemNavegador)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$endereco = 'http://127.0.0.1:8080'

function Get-ContaCriada {
    try { (Invoke-RestMethod "$endereco/api/auth/status" -TimeoutSec 2).contaCriada } catch { $null }
}

if ($null -ne (Get-ContaCriada)) {
    Write-Host "O FluxaFinance já está aberto em $endereco"
    if (-not $SemNavegador) { Start-Process $endereco }
    exit 0
}

if (-not (Test-Path .env.local)) {
    $gerador = [Security.Cryptography.RandomNumberGenerator]::Create()
    $linhas = foreach ($nome in 'FLUXA_JWT_SECRET', 'FLUXA_BOOTSTRAP_KEY') {
        $bytes = New-Object byte[] 32
        $gerador.GetBytes($bytes)
        "$nome=$([Convert]::ToBase64String($bytes))"
    }
    [IO.File]::WriteAllLines("$PSScriptRoot\.env.local", $linhas)
}
# Variáveis já definidas no computador têm preferência sobre o arquivo.
foreach ($linha in Get-Content .env.local) {
    $nome, $valor = $linha -split '=', 2
    if ($nome -like 'FLUXA_*' -and -not [Environment]::GetEnvironmentVariable($nome)) {
        [Environment]::SetEnvironmentVariable($nome, $valor)
    }
}

# Compila quando ainda não há programa pronto ou quando o código mudou depois da última compilação.
$marca = 'target\.compilado'
$fontes = @(Get-ChildItem src\main\java, frontend\src, frontend\public -Recurse -File) +
    @(Get-Item pom.xml, src\main\resources\application.properties, frontend\index.html, frontend\package.json, frontend\vite.config.ts)
$programa = Get-ChildItem target\*.jar -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $programa -or -not (Test-Path $marca) -or ($fontes | Where-Object LastWriteTime -gt (Get-Item $marca).LastWriteTime)) {
    foreach ($comando in 'java', 'npm.cmd') {
        if (-not (Get-Command $comando -ErrorAction SilentlyContinue)) { throw "Falta instalar: $comando (são necessários Java 25 e Node.js 22)." }
    }
    Write-Host 'Compilando o FluxaFinance. Isso acontece na primeira vez e quando o código muda.'
    $inicio = Get-Date
    $instalado = Get-Item frontend\node_modules\.package-lock.json -Force -ErrorAction SilentlyContinue
    if (-not $instalado -or (Get-Item frontend\package-lock.json).LastWriteTime -gt $instalado.LastWriteTime) {
        & npm.cmd --prefix frontend ci --ignore-scripts --no-fund
        if ($LASTEXITCODE) { throw 'Não foi possível instalar as dependências da interface.' }
    }
    & npm.cmd --prefix frontend run build
    if ($LASTEXITCODE) { throw 'A interface não compilou.' }
    & .\mvnw.cmd -q package -DskipTests
    if ($LASTEXITCODE) { throw 'O programa não compilou.' }
    $programa = Get-ChildItem target\*.jar | Select-Object -First 1
    New-Item $marca -ItemType File -Force | Out-Null
    (Get-Item $marca).LastWriteTime = $inicio
}

$processo = Start-Process java -ArgumentList '-jar', "`"$($programa.FullName)`"" -NoNewWindow -PassThru
try {
    while ($null -eq ($conta = Get-ContaCriada)) {
        if ($processo.HasExited) { throw 'O FluxaFinance não abriu. A causa está nas mensagens acima.' }
        Start-Sleep -Milliseconds 500
    }
    Write-Host "`nFluxa aberto em $endereco. Feche esta janela para encerrar."
    if (-not $conta) { Write-Host "`nChave de instalação, para criar sua conta:`n$env:FLUXA_BOOTSTRAP_KEY`n" }
    if (-not $SemNavegador) { Start-Process $endereco }
    $processo.WaitForExit()
} finally {
    if (-not $processo.HasExited) { $processo.Kill() }
}
