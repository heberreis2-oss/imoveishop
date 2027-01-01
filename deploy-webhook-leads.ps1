& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'
    Set-Location -LiteralPath 'K:\HEBER-REIS-IMOVEIS'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $expectedProjectName = 'crm'
    $functionName = 'app_69cc5d8d80_webhook_leads'
    $sourceDirectory = Join-Path $PWD "supabase\proposals\functions\$functionName"
    $stageRoot = $null

    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) {
        throw 'Token temporario indisponivel nesta sessao.'
    }
    foreach ($required in @('index.ts', 'secret-key.ts')) {
        if (-not (Test-Path -LiteralPath (Join-Path $sourceDirectory $required) -PathType Leaf)) {
            throw "Arquivo local ausente: $required"
        }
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

    $functions = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" -Headers $headers -Method Get
    $matches = @($functions | Where-Object { $_.name -eq $functionName })
    if ($matches.Count -ne 1) { throw 'Funcao nao encontrada de forma inequivoca.' }
    $current = $matches[0]
    if ($current.verify_jwt -isnot [bool]) { throw 'verify_jwt original nao e booleano.' }
    $originalVerifyJwt = [bool]$current.verify_jwt
    $originalVersion = 0L
    if (-not [long]::TryParse([string]$current.version, [ref]$originalVersion)) {
        throw 'Versao original nao identificada.'
    }

    try {
        $stageRoot = Join-Path $env:TEMP ("heber-webhook-deploy-" + [guid]::NewGuid().ToString('N'))
        $stageFunction = Join-Path $stageRoot "supabase\functions\$functionName"
        New-Item -ItemType Directory -Path $stageFunction -Force | Out-Null
        Copy-Item -Path (Join-Path $sourceDirectory '*') -Destination $stageFunction -Recurse -Force

        $arguments = @(
            '--yes', 'supabase@3.6.0', 'functions', 'deploy', $functionName,
            "--remote=$projectRef", '--use-api', '--yes', '--workdir', $stageRoot
        )
        if (-not $originalVerifyJwt) { $arguments += '--no-verify-jwt' }
        & npx @arguments
        if ($LASTEXITCODE -ne 0) { throw "Deploy falhou. Codigo: $LASTEXITCODE" }
    }
    finally {
        if ($null -ne $stageRoot -and (Test-Path -LiteralPath $stageRoot)) {
            Remove-Item -LiteralPath $stageRoot -Recurse -Force
        }
    }

    $functionsAfter = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" -Headers $headers -Method Get
    $deployedMatches = @($functionsAfter | Where-Object { $_.name -eq $functionName })
    if ($deployedMatches.Count -ne 1) { throw 'Funcao publicada nao encontrada.' }
    $deployed = $deployedMatches[0]
    if ($deployed.verify_jwt -isnot [bool] -or [bool]$deployed.verify_jwt -ne $originalVerifyJwt) {
        throw 'verify_jwt foi alterado ou nao pode ser validado.'
    }
    $deployedVersion = 0L
    if (-not [long]::TryParse([string]$deployed.version, [ref]$deployedVersion) -or $deployedVersion -le $originalVersion) {
        throw 'A versao nao foi incrementada.'
    }
    if ([string]$deployed.status -ne 'ACTIVE') { throw "Status inesperado: $($deployed.status)" }

    [pscustomobject]@{
        ProjectId = $project.id; ProjectName = $project.name; CliVersion = $cliVersion
        Function = $deployed.name; Status = $deployed.status
        VerifyJwtAntes = $originalVerifyJwt; VerifyJwtDepois = [bool]$deployed.verify_jwt
        VersaoAntes = $originalVersion; VersaoDepois = $deployedVersion
    }
}
