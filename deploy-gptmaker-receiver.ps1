& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    Set-Location -LiteralPath 'K:\HEBER-REIS-IMOVEIS'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $expectedProjectName = 'crm'
    $functionName = 'app_69cc5d8d80_receive_lead'
    $sourceDirectory = Join-Path $PWD "supabase\proposals\functions\$functionName"
    $supabaseCli = @('--yes', 'supabase@3.6.0')
    $stageRoot = $null

    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) {
        throw 'Token temporario indisponivel nesta sessao.'
    }

    if (-not (Test-Path -LiteralPath (Join-Path $sourceDirectory 'index.ts') -PathType Leaf)) {
        throw 'index.ts do receptor nao encontrado.'
    }

    if (-not (Test-Path -LiteralPath (Join-Path $sourceDirectory 'secret-key.ts') -PathType Leaf)) {
        throw 'Dependencia local secret-key.ts nao encontrada.'
    }

    $cliVersion = (& npx @supabaseCli --version | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $cliVersion -ne '3.6.0') {
        throw "Versao inesperada da CLI: $cliVersion"
    }

    $headers = @{ Authorization = "Bearer $env:SUPABASE_ACCESS_TOKEN" }
    $project = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef" -Headers $headers -Method Get
    if ($project.id -ne $projectRef -or $project.name -ne $expectedProjectName) {
        throw 'Projeto incorreto. Deploy interrompido.'
    }

    $before = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" -Headers $headers -Method Get
    $matches = @($before | Where-Object { $_.name -eq $functionName })
    if ($matches.Count -ne 1) {
        throw 'Funcao receptora nao encontrada de forma inequivoca.'
    }

    $current = $matches[0]
    if ($current.verify_jwt -isnot [bool]) {
        throw 'verify_jwt original nao e explicitamente true ou false.'
    }

    $originalVerifyJwt = [bool]$current.verify_jwt
    $originalVersion = 0L
    if (-not [long]::TryParse([string]$current.version, [ref]$originalVersion)) {
        throw 'Versao original nao identificada.'
    }

    try {
        $stageRoot = Join-Path $env:TEMP ("heber-gptmaker-deploy-" + [guid]::NewGuid().ToString('N'))
        $stageFunction = Join-Path $stageRoot "supabase\functions\$functionName"
        New-Item -ItemType Directory -Path $stageFunction -Force | Out-Null

        # Copia index.ts e todas as dependencias locais do receptor.
        Copy-Item -Path (Join-Path $sourceDirectory '*') -Destination $stageFunction -Recurse -Force

        $deployArguments = @(
            '--yes', 'supabase@3.6.0', 'functions', 'deploy', $functionName,
            "--remote=$projectRef", '--use-api', '--yes', '--workdir', $stageRoot
        )
        if (-not $originalVerifyJwt) {
            $deployArguments += '--no-verify-jwt'
        }

        & npx @deployArguments
        if ($LASTEXITCODE -ne 0) {
            throw "Deploy falhou. Codigo: $LASTEXITCODE"
        }
    }
    finally {
        if ($null -ne $stageRoot -and (Test-Path -LiteralPath $stageRoot)) {
            Remove-Item -LiteralPath $stageRoot -Recurse -Force
        }
    }

    $after = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" -Headers $headers -Method Get
    $deployedMatches = @($after | Where-Object { $_.name -eq $functionName })
    if ($deployedMatches.Count -ne 1) {
        throw 'Funcao publicada nao encontrada.'
    }

    $deployed = $deployedMatches[0]
    if ($deployed.verify_jwt -isnot [bool] -or [bool]$deployed.verify_jwt -ne $originalVerifyJwt) {
        throw 'verify_jwt foi alterado ou nao pode ser validado.'
    }

    $deployedVersion = 0L
    if (-not [long]::TryParse([string]$deployed.version, [ref]$deployedVersion) -or $deployedVersion -le $originalVersion) {
        throw 'A versao da funcao nao foi incrementada.'
    }

    if ([string]$deployed.status -ne 'ACTIVE') {
        throw "Status inesperado: $($deployed.status)"
    }

    [pscustomobject]@{
        ProjectId       = $project.id
        ProjectName     = $project.name
        CliVersion      = $cliVersion
        Function        = $deployed.name
        Status          = $deployed.status
        VerifyJwtAntes  = $originalVerifyJwt
        VerifyJwtDepois = [bool]$deployed.verify_jwt
        VersaoAntes     = $originalVersion
        VersaoDepois    = $deployedVersion
    }
}
