& {
    $ErrorActionPreference = 'Stop'
    $projectRef = 'lwqjdxvzxollwkcqmbjc'
    $functionName = 'app_69cc5d8d80_webhook_leads'
    $backupZip = 'K:\VELLANCE\RAR.CONSTRUCAO DO SITE\BACKUP-CRM-VELLANCE\edge-functions\app_69cc5d8d80_webhook_leads.zip'
    $tempRoot = Join-Path $env:TEMP ("verify-webhook-" + [guid]::NewGuid().ToString('N'))

    if ([string]::IsNullOrWhiteSpace($env:SUPABASE_ACCESS_TOKEN)) {
        throw 'SUPABASE_ACCESS_TOKEN indisponivel nesta sessao.'
    }

    try {
        New-Item -ItemType Directory -Path (Join-Path $tempRoot 'supabase') -Force | Out-Null

        $cliVersion = (& npx --yes supabase@3.6.0 --version | Out-String).Trim()
        if ($LASTEXITCODE -ne 0 -or $cliVersion -ne '3.6.0') {
            throw "Versao inesperada da CLI: $cliVersion"
        }

        & npx --yes supabase@3.6.0 functions download $functionName `
            "--remote=$projectRef" `
            --use-api `
            --yes `
            --workdir $tempRoot

        if ($LASTEXITCODE -ne 0) {
            throw 'Falha ao baixar a funcao remota.'
        }

        $remoteFile = Join-Path $tempRoot "supabase\functions\$functionName\index.ts"
        if (-not (Test-Path -LiteralPath $remoteFile -PathType Leaf)) {
            throw 'index.ts remoto nao encontrado.'
        }

        Add-Type -AssemblyName System.IO.Compression.FileSystem
        $archive = [IO.Compression.ZipFile]::OpenRead($backupZip)

        try {
            $entry = $archive.GetEntry('source/index.ts')
            if ($null -eq $entry) {
                throw 'index.ts nao encontrado no backup.'
            }

            $reader = New-Object IO.StreamReader($entry.Open())
            try {
                $backupCode = $reader.ReadToEnd()
            }
            finally {
                $reader.Dispose()
            }
        }
        finally {
            $archive.Dispose()
        }

        $remoteCode = [IO.File]::ReadAllText($remoteFile)
        $normalize = {
            param([string]$value)
            (($value -replace "`r`n", "`n").TrimEnd())
        }

        if ((& $normalize $remoteCode) -ceq (& $normalize $backupCode)) {
            Write-Host 'CORRESPONDE: o codigo remoto e identico ao backup utilizado.' -ForegroundColor Green
        }
        else {
            Write-Host 'NAO CORRESPONDE: deploy interrompido; o codigo remoto difere do backup.' -ForegroundColor Yellow
            exit 2
        }
    }
    finally {
        if (Test-Path -LiteralPath $tempRoot) {
            Remove-Item -LiteralPath $tempRoot -Recurse -Force
        }
    }
}
