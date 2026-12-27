# Download FireSend

> The app: Windows 10 and 11, 64-bit. The command line: Windows and Linux. Direct links, sizes and SHA-256 of all versions, newest first. Page for people: {{site}}/download

## Command line

- Windows (PowerShell): `{{installWindows}}`
- Linux (x86_64, glibc {{glibc}} or newer): `{{installLinux}}`

Use these and not the files below: they check the file, put it on the PATH, and update it. Details: [{{ai}}/cli]({{ai}}/cli)

{{downloadsMd}}

## Check the setup

```powershell
(Get-FileHash .\{{setupName}}).Hash -eq "{{setupSum}}"
```

## Install the app without a window

```powershell
Start-Process .\{{setupName}} -ArgumentList '/S' -Wait -PassThru | Select-Object ExitCode
```

0 is success. 2 means it refused and changed nothing, for example while a FireSend with unsaved text is open. It installs for the current user to `%LOCALAPPDATA%\FireSend Desktop` and needs no administrator. If Microsoft WebView2 is missing it is fetched too. Remove it silently with `"%LOCALAPPDATA%\FireSend Desktop\uninstall.exe" /S` (keeps the user's servers and settings).
