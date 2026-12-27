# FireSend command line for Windows 10 and 11. Install or update it with:
#   irm {{site}}/install.ps1 | iex
# It downloads one file, checks it, puts it in your user folder and adds that folder to your PATH. No administrator needed.
& {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'
    $url = '{{cliWinUrl}}'
    $sha = '{{cliWinSum}}'
    $dir = Join-Path $env:LOCALAPPDATA 'Programs\FireSend CLI'
    $exe = Join-Path $dir 'firesend.exe'
    if (-not [Environment]::Is64BitOperatingSystem) { throw 'FireSend needs a 64-bit Windows. Nothing was changed.' }
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    $tmp = Join-Path ([IO.Path]::GetTempPath()) ('firesend-' + [guid]::NewGuid())
    New-Item -ItemType Directory $tmp | Out-Null
    try {
        Write-Host 'Downloading FireSend {{version}} ({{cliWinSize}}) ...'
        Invoke-WebRequest $url -OutFile "$tmp\cli.zip" -UseBasicParsing
        if ((Get-FileHash "$tmp\cli.zip" -Algorithm SHA256).Hash -ne $sha) { throw 'The downloaded file is not the right one (checksum). Nothing was changed.' }
        Expand-Archive "$tmp\cli.zip" "$tmp\cli"
        $version = & "$tmp\cli\firesend.exe" --version
        if ($LASTEXITCODE -ne 0) { throw 'The program does not start on this PC. Nothing was changed.' }

        New-Item -ItemType Directory $dir -Force | Out-Null
        Get-ChildItem $dir -Filter 'old-*.exe' | Remove-Item -ErrorAction SilentlyContinue
        # A program that runs can't be replaced, but it can be renamed: an assistant may be using it right now.
        $old = Join-Path $dir ('old-' + [guid]::NewGuid() + '.exe')
        $had = Test-Path $exe
        if ($had) { Move-Item $exe $old }
        try { Copy-Item "$tmp\cli\firesend.exe" $exe } catch { if ($had) { Move-Item $old $exe -Force }; throw }
        if ($had) { Remove-Item $old -ErrorAction SilentlyContinue }
        Copy-Item "$tmp\cli\LICENSE.txt" $dir -Force
    } finally {
        Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
    }

    # The PATH of the user, exactly as it is stored: %NAMES% in it must stay names.
    $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
    $path = [string]$key.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
    if (($path -split ';') -notcontains $dir) {
        $key.SetValue('Path', ((@($path.TrimEnd(';'), $dir) -ne '') -join ';'), 'ExpandString')
        # Tells Windows that the environment changed, so new terminals see it.
        [Environment]::SetEnvironmentVariable('FIRESEND_PATH_CHANGED', $null, 'User')
    }
    $key.Close()
    if (($env:Path -split ';') -notcontains $dir) { $env:Path = $env:Path.TrimEnd(';') + ';' + $dir }

    Write-Host "Installed: $version, in $dir"
    Write-Host 'Try: firesend --help      Guide: {{site}}/cli'
}
