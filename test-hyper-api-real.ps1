& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $functionName = 'hyper-api'
    $functionUrl = "https://$projectRef.supabase.co/functions/v1/$functionName"

    if ([string]::IsNullOrWhiteSpace($env:CRM_SUPABASE_ANON_KEY)) {
        throw 'Defina CRM_SUPABASE_ANON_KEY nesta sessao com a chave anon JWT do projeto CRM.'
    }

    if (($env:CRM_SUPABASE_ANON_KEY -split '\.').Count -ne 3) {
        throw 'CRM_SUPABASE_ANON_KEY nao possui o formato JWT exigido pela funcao com verify_jwt=true.'
    }

    $testId = 'HR-TELEGRAM-' + [guid]::NewGuid().ToString('N').Substring(0, 12).ToUpperInvariant()
    $payload = @{
        record = @{
            nome               = "TESTE - HEBER REIS IMOVEIS - Cliente ficticio - $testId"
            telefone           = '+554400000000'
            email              = "teste-$($testId.ToLowerInvariant())@example.invalid"
            origem             = 'heber-reis-imoveis'
            property_reference = "IMOVEL-FICTICIO-$testId"
            finalidade         = 'TESTE - HEBER REIS IMOVEIS - validacao controlada da notificacao'
        }
    } | ConvertTo-Json -Depth 4 -Compress

    $headers = @{
        Authorization = "Bearer $env:CRM_SUPABASE_ANON_KEY"
        apikey        = $env:CRM_SUPABASE_ANON_KEY
        'Content-Type' = 'application/json'
    }

    Write-Host "Enviando um unico teste controlado: $testId"

    $response = Invoke-RestMethod `
        -Uri $functionUrl `
        -Method Post `
        -Headers $headers `
        -Body $payload `
        -TimeoutSec 15

    if ($response.success -ne $true -or $response.delivered -ne $true) {
        throw 'A hyper-api nao confirmou a entrega ao Telegram.'
    }

    [pscustomobject]@{
        ProjectId = $projectRef
        Function  = $functionName
        TestId    = $testId
        Accepted  = [bool]$response.success
        Delivered = [bool]$response.delivered
        NextStep  = "Confirmar manualmente no Telegram uma unica mensagem com o identificador $testId."
    }
}
