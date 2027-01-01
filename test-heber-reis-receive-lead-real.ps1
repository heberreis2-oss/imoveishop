& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $functionName = 'heber_reis_receive_lead'
    $keyId = $env:CRM_INTEGRATION_KEY_ID
    $secret = $env:CRM_INTEGRATION_HMAC_SECRET
    $nonce = '00000000-0000-4000-8000-000000000015'
    $idempotencyKey = '10000000-0000-4000-8000-000000000015'
    $requestId = '20000000-0000-4000-8000-000000000015'

    if ([string]::IsNullOrWhiteSpace($keyId) -or [string]::IsNullOrWhiteSpace($secret) -or $secret.Length -lt 32) {
        throw 'Credenciais HMAC da sessao atual indisponiveis ou invalidas.'
    }

    $timestamp = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString()
    $payload = [ordered]@{
        request_id = $requestId
        occurred_at = [DateTime]::UtcNow.ToString('o')
        source = [ordered]@{ system = 'heber-reis-imoveis'; channel = 'general-contact'; campaign = 'teste-integrado-controlado' }
        contact = [ordered]@{ name = 'TESTE INTEGRADO HEBER REIS IMOVEIS'; email = 'teste.integracao.hr.20261213@example.com' }
        interest = [ordered]@{ property_id = $null; property_reference = $null; property_url = $null; message = 'Lead ficticio para validacao integrada controlada.' }
        privacy = [ordered]@{ consent = $true; consent_text_version = 'teste-v1' }
    }
    $body = $payload | ConvertTo-Json -Depth 8 -Compress
    $utf8 = New-Object Text.UTF8Encoding($false)
    $sha = [Security.Cryptography.SHA256]::Create()
    $hmac = $null
    try {
        $payloadHash = -join ($sha.ComputeHash($utf8.GetBytes($body)) | ForEach-Object { $_.ToString('x2') })
        $canonical = @('POST', "/functions/v1/$functionName", '1', $timestamp, $nonce, $idempotencyKey, $payloadHash) -join "`n"
        $hmac = New-Object Security.Cryptography.HMACSHA256 -ArgumentList (,$utf8.GetBytes($secret))
        $signature = 'v1=' + (-join ($hmac.ComputeHash($utf8.GetBytes($canonical)) | ForEach-Object { $_.ToString('x2') }))

        $response = Invoke-WebRequest -UseBasicParsing `
            -Uri "https://$projectRef.supabase.co/functions/v1/$functionName" `
            -Method Post `
            -ContentType 'application/json; charset=utf-8' `
            -Headers @{
                'x-hr-integration-version' = '1'
                'x-hr-key-id' = $keyId
                'x-hr-timestamp' = $timestamp
                'x-hr-nonce' = $nonce
                'idempotency-key' = $idempotencyKey
                'x-hr-signature' = $signature
            } `
            -Body $utf8.GetBytes($body)

        $result = $response.Content | ConvertFrom-Json
        if ([int]$response.StatusCode -ne 201 -or $result.status -ne 'created' -or $result.request_id -ne $requestId) {
            throw 'Resposta inesperada no teste integrado.'
        }
        [pscustomobject]@{
            StatusCode = [int]$response.StatusCode
            Status = $result.status
            LeadId = $result.lead_id
            RequestId = $requestId
            IdempotencyKey = $idempotencyKey
            Nonce = $nonce
        }
    }
    finally {
        if ($null -ne $hmac) { $hmac.Dispose() }
        $sha.Dispose()
        $secret = $null
        $signature = $null
    }
}
