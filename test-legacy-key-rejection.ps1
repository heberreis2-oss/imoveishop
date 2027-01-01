& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $backupFile = 'K:\VELLANCE\RAR.CONSTRUCAO DO SITE\BACKUP-CRM-VELLANCE\constraints_indices_triggers.csv'
    $vellanceEnv = 'K:\VELLANCE\RAR.CONSTRUCAO DO SITE\VELLANCE-atualizado-12-07-26\app\frontend\.env'
    $endpoint = "https://$projectRef.supabase.co/rest/v1/app_69cc5d8d80_leads?select=id&limit=1"

    function Get-JwtPayload {
        param([Parameter(Mandatory = $true)][string]$Token)

        $part = $Token.Split('.')[1].Replace('-', '+').Replace('_', '/')
        while (($part.Length % 4) -ne 0) {
            $part += '='
        }

        $json = [Text.Encoding]::UTF8.GetString(
            [Convert]::FromBase64String($part)
        )

        return $json | ConvertFrom-Json
    }

    function Invoke-ReadOnlyRejectionTest {
        param(
            [Parameter(Mandatory = $true)][hashtable]$Headers,
            [Parameter(Mandatory = $true)][string]$TestName
        )

        try {
            $response = Invoke-WebRequest `
                -UseBasicParsing `
                -Uri $endpoint `
                -Method Get `
                -Headers $Headers

            $statusCode = [int]$response.StatusCode
        }
        catch [System.Net.WebException] {
            if ($null -eq $_.Exception.Response) {
                throw "$TestName falhou sem resposta HTTP."
            }

            $statusCode = [int]$_.Exception.Response.StatusCode
            $_.Exception.Response.Dispose()
        }

        if ($statusCode -ne 401) {
            throw "$TestName falhou: HTTP $statusCode em vez de HTTP 401."
        }

        Write-Host "$TestName`: REJEITADA COM HTTP 401" -ForegroundColor Green
    }

    if (-not (Test-Path -LiteralPath $backupFile -PathType Leaf)) {
        throw 'Backup local da credencial antiga nao encontrado.'
    }

    if (-not (Test-Path -LiteralPath $vellanceEnv -PathType Leaf)) {
        throw 'Arquivo local com a chave publicavel moderna nao encontrado.'
    }

    $backupText = [IO.File]::ReadAllText($backupFile)
    $legacyTokens = New-Object 'System.Collections.Generic.HashSet[string]'

    foreach ($match in [regex]::Matches(
        $backupText,
        'eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}'
    )) {
        try {
            $payload = Get-JwtPayload -Token $match.Value

            if (
                [string]$payload.ref -eq $projectRef -and
                [string]$payload.role -eq 'service_role'
            ) {
                [void]$legacyTokens.Add($match.Value)
            }
        }
        catch {
            continue
        }
    }

    if ($legacyTokens.Count -ne 1) {
        throw 'A credencial service_role antiga nao foi identificada de forma inequivoca.'
    }

    $legacyServiceRole = @($legacyTokens)[0]

    $publishableMatches = @(
        Get-Content -LiteralPath $vellanceEnv |
            Where-Object { $_ -match '^\s*VITE_SUPABASE_ANON_KEY\s*=' }
    )

    if ($publishableMatches.Count -ne 1) {
        throw 'A chave publicavel moderna nao foi identificada de forma inequivoca.'
    }

    $publishableKey = (
        $publishableMatches[0] -split '=', 2
    )[1].Trim().Trim('"').Trim("'")

    if (-not $publishableKey.StartsWith('sb_publishable_')) {
        throw 'A chave local encontrada nao possui formato publicavel moderno.'
    }

    Invoke-ReadOnlyRejectionTest `
        -TestName 'Service role antiga como apikey' `
        -Headers @{
            apikey = $legacyServiceRole
            'Cache-Control' = 'no-store'
        }

    Invoke-ReadOnlyRejectionTest `
        -TestName 'Service role antiga como Bearer JWT' `
        -Headers @{
            apikey = $publishableKey
            Authorization = "Bearer $legacyServiceRole"
            'Cache-Control' = 'no-store'
        }

    $legacyServiceRole = $null
    $publishableKey = $null
    $backupText = $null
}
