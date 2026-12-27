# Download FireSend

The command, for you or a script. It checks the file itself:

- Windows (PowerShell): `{{installWindows}}`
- Linux (x86_64, glibc {{glibc}} or newer): `{{installLinux}}`

The app, for a person: {{site}}

{{downloadsMd}}

Older versions: {{site}}/download

## Install the app without a window

```powershell
Start-Process .\{{setupName}} -ArgumentList '/S' -Wait -PassThru | Select-Object ExitCode
```

0: done. 2: it refused and changed nothing, for example because FireSend is open with unsaved text.
Remove it: `"%LOCALAPPDATA%\FireSend Desktop\uninstall.exe" /S`. Servers and settings stay.
