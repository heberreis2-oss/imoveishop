& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    $environmentPath = Join-Path $PSScriptRoot '.env.local'
    $temporaryPath = Join-Path $PSScriptRoot ('.env.local.' + [guid]::NewGuid().ToString('N') + '.tmp')
    $endpoint = $env:CRM_INTEGRATION_URL

    if (-not (Test-Path -LiteralPath $environmentPath -PathType Leaf)) {
        throw '.env.local nao encontrado.'
    }
    if ([string]::IsNullOrWhiteSpace($env:CRM_INTEGRATION_KEY_ID)) {
        throw 'CRM_INTEGRATION_KEY_ID indisponivel neste PowerShell.'
    }
    if ([string]::IsNullOrWhiteSpace($env:CRM_INTEGRATION_HMAC_SECRET) -or $env:CRM_INTEGRATION_HMAC_SECRET.Length -lt 32) {
        throw 'CRM_INTEGRATION_HMAC_SECRET indisponivel ou invalido neste PowerShell.'
    }

    $lines = [Collections.Generic.List[string]](Get-Content -LiteralPath $environmentPath)
    $desired = [ordered]@{
        CRM_INTEGRATION_ENABLED = 'true'
        CRM_INTEGRATION_URL = $endpoint
        CRM_INTEGRATION_KEY_ID = $env:CRM_INTEGRATION_KEY_ID
        CRM_INTEGRATION_HMAC_SECRET = $env:CRM_INTEGRATION_HMAC_SECRET
    }

    foreach ($name in $desired.Keys) {
        $entries = @()
        for ($index = 0; $index -lt $lines.Count; $index++) {
            if ($lines[$index] -match ('^\s*' + [regex]::Escape($name) + '\s*=(.*)$')) {
                $entries += [pscustomobject]@{ Index = $index; Value = $Matches[1] }
            }
        }
        if ($entries.Count -gt 1) {
            throw "Configuracao duplicada em .env.local: $name"
        }
        if ($entries.Count -eq 1) {
            if ($name -eq 'CRM_INTEGRATION_ENABLED') {
                $lines[$entries[0].Index] = 'CRM_INTEGRATION_ENABLED=true'
            }
            elseif ($entries[0].Value -cne $desired[$name]) {
                throw "Configuracao existente divergente; nenhuma linha foi alterada: $name"
            }
        }
        else {
            $lines.Add("$name=$($desired[$name])")
        }
    }

    try {
        [IO.File]::WriteAllLines($temporaryPath, $lines, (New-Object Text.UTF8Encoding($false)))
        Move-Item -LiteralPath $temporaryPath -Destination $environmentPath -Force
        Write-Host 'Integracao CRM ativada no ambiente local; valores sensiveis nao foram exibidos.' -ForegroundColor Green
    }
    finally {
        if (Test-Path -LiteralPath $temporaryPath) {
            Remove-Item -LiteralPath $temporaryPath -Force
        }
    }
}
