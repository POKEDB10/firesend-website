# Download FireSend

> Direct links, sizes and SHA-256 of all versions, newest first. Windows 10 and 11, 64-bit. Page for people: {{site}}/download

{{downloadsMd}}

## Check a file

```powershell
(Get-FileHash .\{{setupName}}).Hash -eq "{{setupSum}}"
```

## Install without a window

```powershell
Start-Process .\{{setupName}} -ArgumentList '/S' -Wait -PassThru | Select-Object ExitCode
```

0 is success. 2 means it refused and changed nothing, for example while a FireSend with unsaved text is open. It installs for the current user to `%LOCALAPPDATA%\FireSend Desktop` and needs no administrator. If Microsoft WebView2 is missing it is fetched too. Remove it silently with `"%LOCALAPPDATA%\FireSend Desktop\uninstall.exe" /S` (keeps the user's servers and settings).

The CLI ZIP needs no installation: unpack `firesend.exe` and run it.
