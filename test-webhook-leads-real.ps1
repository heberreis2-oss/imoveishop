& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $functionName = 'app_69cc5d8d80_webhook_leads'
    $endpoint = "https://$projectRef.supabase.co/functions/v1/$functionName"
    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) {
        throw 'Token temporario indisponivel para validar verify_jwt.'
    }

    $managementHeaders = @{ Authorization = "Bearer $env:SUPABASE_ACCESS_TOKEN" }
    $functions = Invoke-RestMethod -Uri "https://api.supabase.com/v1/projects/$projectRef/functions" -Headers $managementHeaders -Method Get
    $matches = @($functions | Where-Object { $_.name -eq $functionName })
    if ($matches.Count -ne 1 -or $matches[0].verify_jwt -isnot [bool]) {
        throw 'Funcao ou verify_jwt nao identificado.'
    }

    $requestHeaders = @{}
    if ([bool]$matches[0].verify_jwt) {
        if ([string]::IsNullOrWhiteSpace($env:CRM_EDGE_FUNCTION_TEST_JWT)) {
            throw 'CRM_EDGE_FUNCTION_TEST_JWT e obrigatorio enquanto verify_jwt=true.'
        }
        $requestHeaders.Authorization = "Bearer $env:CRM_EDGE_FUNCTION_TEST_JWT"
    }

    $payload = @{
        nome = 'TESTE CONTROLADO WEBHOOK LEADS - SECRET KEY'
        email = 'teste-webhook-secret@example.invalid'
        telefone = '449000000711'
        origem = 'teste-controlado-webhook'
        canal = 'Teste controlado'
        resumo = 'Validacao controlada da chave secreta exclusiva.'
        observacoes = 'Registro ficticio para exclusao imediata.'
    } | ConvertTo-Json -Compress

    # Exatamente uma requisicao de criacao.
    $response = Invoke-RestMethod -Uri $endpoint -Method Post -Headers $requestHeaders -ContentType 'application/json' -Body $payload
    if ($response.success -ne $true -or $null -eq $response.lead -or [string]::IsNullOrWhiteSpace([string]$response.lead.id)) {
        throw 'A funcao nao confirmou a criacao controlada.'
    }

    [pscustomobject]@{
        Success = $true
        LeadId = [string]$response.lead.id
        FixtureEmail = 'teste-webhook-secret@example.invalid'
        CleanupRequired = $true
    }
}
