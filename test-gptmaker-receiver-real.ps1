& {
    Set-StrictMode -Version Latest
    $ErrorActionPreference = 'Stop'

    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $functionName = 'app_69cc5d8d80_receive_lead'
    $endpoint = "https://$projectRef.supabase.co/functions/v1/$functionName"
    $fixtureName = 'TESTE CONTROLADO GPTMAKER - SECRET KEY'
    $fixtureRecipient = '5544900000707'

    $payload = @{
        name = $fixtureName
        channel = 'GPTMaker'
        interactionId = ''
        recipient = $fixtureRecipient
    } | ConvertTo-Json -Compress

    # Uma unica requisicao. Nenhuma credencial e enviada pelo teste.
    $response = Invoke-RestMethod `
        -Uri $endpoint `
        -Method Post `
        -ContentType 'application/json' `
        -Body $payload

    if ($response.success -ne $true) {
        throw 'O receptor nao confirmou sucesso.'
    }

    if ($null -eq $response.lead -or [string]::IsNullOrWhiteSpace([string]$response.lead.id)) {
        throw 'O receptor nao retornou o novo lead controlado.'
    }

    [pscustomobject]@{
        Success = $true
        LeadId = [string]$response.lead.id
        FixtureName = $fixtureName
        StoredPhone = '449000000707'
        CleanupRequired = $true
    }
}
