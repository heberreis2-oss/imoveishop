param(
    [switch]$DisableJwtVerification,
    [switch]$EnableJwtVerification
)

& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    Set-Location -LiteralPath 'K:\HEBER-REIS-IMOVEIS'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $expectedProjectName = 'crm'
    $functionName = 'hyper-api'
    $sourceDirectory = Join-Path $PWD 'supabase\proposals\functions\hyper-api'
    $supabaseCli = @('--yes', 'supabase@3.6.0')

    if ($DisableJwtVerification -and $EnableJwtVerification) {
        throw 'Escolha apenas uma alteracao de verify_jwt.'
    }

    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) {
        throw 'SUPABASE_ACCESS_TOKEN nao esta disponivel nesta sessao.'
    }

    foreach ($requiredFile in @('index.ts', 'handler.ts')) {
        $requiredPath = Join-Path $sourceDirectory $requiredFile

        if (-not (Test-Path -LiteralPath $requiredPath -PathType Leaf)) {
            throw "Arquivo obrigatorio nao encontrado: $requiredPath"
        }
    }

    Write-Host 'Verificando Supabase CLI...'

    $cliVersion = (& npx @supabaseCli --version | Out-String).Trim()

    if ($LASTEXITCODE -ne 0) {
        throw "Nao foi possivel executar a Supabase CLI. Codigo: $LASTEXITCODE"
    }

    if ($cliVersion -ne '3.6.0') {
        throw "Versao inesperada da Supabase CLI: $cliVersion"
    }

    $headers = @{
        Authorization = "Bearer $env:SUPABASE_ACCESS_TOKEN"
    }

    Write-Host 'Confirmando projeto CRM...'

    $project = Invoke-RestMethod `
        -Uri "https://api.supabase.com/v1/projects/$projectRef" `
        -Headers $headers `
        -Method Get

    if ($project.id -ne $projectRef -or $project.name -ne $expectedProjectName) {
        throw "Projeto incorreto. Esperado: $expectedProjectName ($projectRef)."
    }

    $before = Invoke-RestMethod `
        -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" `
        -Headers $headers `
        -Method Get

    $currentMatches = @($before | Where-Object {
        $_.name -eq $functionName
    })

    if ($currentMatches.Count -ne 1) {
        throw "Era esperada exatamente uma funcao existente chamada $functionName."
    }

    $current = $currentMatches[0]

    if ($current.verify_jwt -isnot [bool]) {
        throw 'verify_jwt original nao retornou explicitamente true ou false.'
    }

    $originalVerifyJwt = [bool]$current.verify_jwt
    $originalVersion = 0L

    if (
        $null -eq $current.version -or
        -not [long]::TryParse([string]$current.version, [ref]$originalVersion)
    ) {
        throw 'A versao original da funcao nao pode ser determinada.'
    }

    $stageRoot = Join-Path `
        $env:TEMP `
        ('heber-hyper-api-deploy-' + [guid]::NewGuid().ToString('N'))

    $stageFunction = Join-Path `
        $stageRoot `
        "supabase\functions\$functionName"

    New-Item `
        -ItemType Directory `
        -Path $stageFunction `
        -Force | Out-Null

    Get-ChildItem -LiteralPath $sourceDirectory -Force | ForEach-Object {
        Copy-Item `
            -LiteralPath $_.FullName `
            -Destination $stageFunction `
            -Recurse `
            -Force
    }

    foreach ($requiredFile in @('index.ts', 'handler.ts')) {
        $stagedPath = Join-Path $stageFunction $requiredFile

        if (-not (Test-Path -LiteralPath $stagedPath -PathType Leaf)) {
            throw "Arquivo obrigatorio nao foi preparado: $stagedPath"
        }
    }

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

    if ($DisableJwtVerification -or ($originalVerifyJwt -eq $false -and -not $EnableJwtVerification)) {
        $deployArguments += '--no-verify-jwt'
    }

    $expectedVerifyJwt = if ($DisableJwtVerification) { $false } elseif ($EnableJwtVerification) { $true } else { $originalVerifyJwt }

    Write-Host 'Iniciando deploy exclusivo da hyper-api...'

    & npx @deployArguments

    if ($LASTEXITCODE -ne 0) {
        throw "Deploy falhou. Codigo: $LASTEXITCODE"
    }

    Write-Host 'Validando deploy...'

    $after = Invoke-RestMethod `
        -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" `
        -Headers $headers `
        -Method Get

    $deployedMatches = @($after | Where-Object {
        $_.name -eq $functionName
    })

    if ($deployedMatches.Count -ne 1) {
        throw 'A hyper-api publicada nao foi encontrada de forma inequivoca.'
    }

    $deployed = $deployedMatches[0]

    if ($deployed.verify_jwt -isnot [bool]) {
        throw 'verify_jwt posterior nao retornou explicitamente true ou false.'
    }

    if ([bool]$deployed.verify_jwt -ne $expectedVerifyJwt) {
        throw "verify_jwt inesperado. Esperado: $expectedVerifyJwt"
    }

    $deployedVersion = 0L

    if (
        $null -eq $deployed.version -or
        -not [long]::TryParse([string]$deployed.version, [ref]$deployedVersion)
    ) {
        throw 'A versao publicada da funcao nao pode ser determinada.'
    }

    if ($deployedVersion -le $originalVersion) {
        throw "A versao nao foi incrementada. Antes: $originalVersion; depois: $deployedVersion."
    }

    if ([string]$deployed.status -ne 'ACTIVE') {
        throw "A funcao nao esta ativa. Status: $($deployed.status)"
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

    Write-Host 'DEPLOY VALIDADO COM SUCESSO.' -ForegroundColor Green
}
