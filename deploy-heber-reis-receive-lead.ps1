& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'
    Set-Location -LiteralPath 'K:\HEBER-REIS-IMOVEIS'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $expectedProjectName = 'crm'
    $functionName = 'heber_reis_receive_lead'
    $sourceFunction = Join-Path $PWD "supabase\functions\$functionName"
    $sourceLibrary = Join-Path $PWD 'src\lib\crm-integration'
    $stageRoot = $null

    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) {
        throw 'Token temporario indisponivel nesta sessao.'
    }
    if (-not (Test-Path -LiteralPath (Join-Path $sourceFunction 'index.ts') -PathType Leaf)) {
        throw 'Fonte da Edge Function nao encontrada.'
    }
    if (-not (Test-Path -LiteralPath $sourceLibrary -PathType Container)) {
        throw 'Dependencias locais da integracao nao encontradas.'
    }

    $cliVersion = (& npx --yes supabase@3.6.0 --version | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $cliVersion -ne '3.6.0') {
        throw "Versao inesperada da CLI: $cliVersion"
    }

    $headers = @{ Authorization = "Bearer $env:SUPABASE_ACCESS_TOKEN" }
    $project = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef" -Headers $headers -Method Get
    if ($project.id -ne $projectRef -or $project.name -ne $expectedProjectName) {
        throw 'Projeto incorreto. Deploy interrompido.'
    }

    $before = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" -Headers $headers -Method Get
    $existing = @($before | Where-Object { $_.name -eq $functionName })
    if ($existing.Count -gt 1) { throw 'Funcao encontrada de forma ambigua.' }
    $originalVersion = if ($existing.Count -eq 1) { [long]$existing[0].version } else { 0L }

    try {
        $stageRoot = Join-Path $env:TEMP ("heber-reis-crm-function-" + [guid]::NewGuid().ToString('N'))
        $stageFunction = Join-Path $stageRoot "supabase\functions\$functionName"
        $stageLibrary = Join-Path $stageRoot 'src\lib\crm-integration'
        New-Item -ItemType Directory -Path $stageFunction, $stageLibrary -Force | Out-Null
        Copy-Item -Path (Join-Path $sourceFunction '*') -Destination $stageFunction -Recurse -Force
        Copy-Item -Path (Join-Path $sourceLibrary '*') -Destination $stageLibrary -Recurse -Force

        & npx --yes supabase@3.6.0 functions deploy $functionName `
            "--remote=$projectRef" --use-api --yes --no-verify-jwt --workdir $stageRoot
        if ($LASTEXITCODE -ne 0) { throw "Deploy falhou. Codigo: $LASTEXITCODE" }
    }
    finally {
        if ($null -ne $stageRoot -and (Test-Path -LiteralPath $stageRoot)) {
            Remove-Item -LiteralPath $stageRoot -Recurse -Force
        }
    }

    $after = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" -Headers $headers -Method Get
    $deployed = @($after | Where-Object { $_.name -eq $functionName })
    if ($deployed.Count -ne 1) { throw 'Funcao publicada nao encontrada.' }
    $deployed = $deployed[0]
    if ($deployed.verify_jwt -isnot [bool] -or [bool]$deployed.verify_jwt) {
        throw 'verify_jwt nao permaneceu false.'
    }
    if ([long]$deployed.version -le $originalVersion) { throw 'Versao nao incrementada.' }
    if ([string]$deployed.status -ne 'ACTIVE') { throw "Status inesperado: $($deployed.status)" }

    [pscustomobject]@{
        ProjectId = $project.id; ProjectName = $project.name; CliVersion = $cliVersion
        Function = $deployed.name; Status = $deployed.status; VerifyJwt = [bool]$deployed.verify_jwt
        VersaoAntes = $originalVersion; VersaoDepois = [long]$deployed.version
    }
}
