& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $functionUrl = "https://$projectRef.supabase.co/functions/v1/hyper-api"

    if ([string]::IsNullOrWhiteSpace($env:CRM_SUPABASE_ANON_KEY)) {
        throw 'CRM_SUPABASE_ANON_KEY nao esta disponivel nesta sessao.'
    }

    $headers = @{
        Authorization  = "Bearer $env:CRM_SUPABASE_ANON_KEY"
        apikey         = $env:CRM_SUPABASE_ANON_KEY
        'Content-Type' = 'application/json'
    }

    $payload = @{
        record = @{
            nome     = 'TESTE SEM ASSINATURA - NAO ENVIAR TELEGRAM'
            telefone = '+554400000000'
            origem   = 'heber-reis-imoveis'
        }
    } | ConvertTo-Json -Depth 4 -Compress

    try {
        Invoke-WebRequest `
            -Uri $functionUrl `
            -Method Post `
            -Headers $headers `
            -Body $payload `
            -TimeoutSec 15 | Out-Null

        throw 'Falha de seguranca: requisicao sem assinatura foi aceita.'
    }
    catch [System.Net.WebException] {
        $statusCode = [int]$_.Exception.Response.StatusCode

        if ($statusCode -ne 401) {
            throw "Status inesperado para requisicao sem assinatura: $statusCode"
        }

        [pscustomobject]@{
            ProjectId = $projectRef
            Function  = 'hyper-api'
            Status    = 401
            Result    = 'UNSIGNED_REQUEST_REJECTED'
        }
    }
}
