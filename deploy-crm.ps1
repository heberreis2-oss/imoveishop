& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    Set-Location -LiteralPath 'K:\HEBER-REIS-IMOVEIS'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $expectedProjectName = 'crm'
    $functionName = 'app_69cc5d8d80_receive_lead'
    $sourceFile = Join-Path $PWD "supabase\proposals\functions\$functionName\index.ts"
    $supabaseCli = @('--yes', 'supabase@3.6.0')

    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) {
        throw 'Token indisponivel nesta sessao.'
    }

    if (-not (Test-Path -LiteralPath $sourceFile -PathType Leaf)) {
        throw "Arquivo nao encontrado: $sourceFile"
    }

    Write-Host "Verificando Supabase CLI..."

    $cliVersion = (& npx @supabaseCli --version | Out-String).Trim()

    if ($LASTEXITCODE -ne 0 -or $cliVersion -ne '3.6.0') {
        throw "Versao inesperada da CLI: $cliVersion"
    }

    $headers = @{
        Authorization = "Bearer $env:SUPABASE_ACCESS_TOKEN"
    }

    Write-Host "Confirmando projeto CRM..."

    $project = Invoke-RestMethod `
        -Uri "https://api.supabase.com/v1/projects/$projectRef" `
        -Headers $headers `
        -Method Get

    if ($project.id -ne $projectRef -or $project.name -ne $expectedProjectName) {
        throw 'Projeto incorreto. Deploy interrompido.'
    }

    $before = Invoke-RestMethod `
        -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" `
        -Headers $headers `
        -Method Get

    $current = @($before | Where-Object {
        $_.name -eq $functionName
    })

    if ($current.Count -ne 1) {
        throw 'Funcao original nao encontrada de forma inequivoca.'
    }

    $current = $current[0]

    if ($current.verify_jwt -isnot [bool]) {
        throw 'Configuracao JWT nao identificada.'
    }

    $originalVerifyJwt = [bool]$current.verify_jwt
    $originalVersion = 0L

    if (-not [long]::TryParse([string]$current.version, [ref]$originalVersion)) {
        throw 'Versao original nao identificada.'
    }

    $stageRoot = Join-Path $env:TEMP `
        ("heber-crm-deploy-" + [guid]::NewGuid().ToString('N'))

    $stageFunction = Join-Path $stageRoot `
        "supabase\functions\$functionName"

    New-Item -ItemType Directory `
        -Path $stageFunction -Force | Out-Null

    Copy-Item -LiteralPath $sourceFile `
        -Destination (Join-Path $stageFunction 'index.ts') `
        -Force

    $deployArguments = @(
        '--yes'
        'supabase@3.6.0'
        'functions'
        'deploy'
        $functionName
        "--remote=$projectRef"
        '--use-api'
        '--yes'
        '--workdir'
        $stageRoot
    )

    if ($originalVerifyJwt -eq $false) {
        $deployArguments += '--no-verify-jwt'
    }

    Write-Host "Iniciando deploy exclusivo da funcao autorizada..."

    & npx @deployArguments

    if ($LASTEXITCODE -ne 0) {
        throw "Deploy falhou. Codigo: $LASTEXITCODE"
    }

    Write-Host "Validando deploy..."

    $after = Invoke-RestMethod `
        -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" `
        -Headers $headers `
        -Method Get

    $deployed = @($after | Where-Object {
        $_.name -eq $functionName
    })

    if ($deployed.Count -ne 1) {
        throw 'Funcao publicada nao encontrada.'
    }

    $deployed = $deployed[0]

    if ($deployed.verify_jwt -isnot [bool]) {
        throw 'Configuracao JWT posterior nao identificada.'
    }

    if ([bool]$deployed.verify_jwt -ne $originalVerifyJwt) {
        throw 'Configuracao JWT alterada. Interrompa e verifique.'
    }

    $deployedVersion = 0L

    if (-not [long]::TryParse([string]$deployed.version, [ref]$deployedVersion)) {
        throw 'Versao publicada nao identificada.'
    }

    if ($deployedVersion -le $originalVersion) {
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
        UpdatedAt       = $deployed.updated_at
    }

    Write-Host "DEPLOY VALIDADO COM SUCESSO." -ForegroundColor Green
}