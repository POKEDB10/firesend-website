# FireSend command line

> `firesend` for Windows and Linux: list, download, upload, sync, copy between servers, delete, over SFTP. Version {{version}}. Version for people: {{site}}/cli

## Install or update

- Windows (PowerShell): `{{installWindows}}`
- Linux (x86_64, glibc {{glibc}} or newer): `{{installLinux}}`

One line, no questions, no administrator or root, no other packages. Ask the user before you run it. It checks the SHA-256 and that the program starts, and changes nothing if either fails (exit code not 0).

- Windows: `%LOCALAPPDATA%\Programs\FireSend CLI\firesend.exe`. From cmd: `powershell -NoProfile -Command "{{installWindows}}"`
- Linux: `~/.local/bin/firesend`, as root `/usr/local/bin/firesend`. If `~/.local/bin` is not on the PATH, it is added to the shell's start file; in the current shell use the full path.
- Not supported: ARM, 32-bit, Alpine (musl), macOS.
- The Windows app brings its own copy, `%LOCALAPPDATA%\FireSend Desktop\firesend.exe`, which is not on the PATH. Both use the same saved servers.
- Remove: delete the folder (Windows) or the file (Linux). Saved servers stay.

## In short

- Write the server before the path: `firesend ls web:/var/www --json`. The names: `firesend servers --json`. Without a name a command works only while exactly one server is saved.
- Always pass `--json`. Exit code: 0 = all work done, 1 = anything else. The JSON is on standard output, the reason for a failure on standard error (plain text, `Command failed: ...`).
- With `--json` it never asks anything, so it never hangs waiting for you. That also means `rm` deletes at once when you run it. `rm` has no dry run: look with `ls` first.
- `put` and `get` take folders too.
- Not possible: running shell commands on the server (use `ssh`), wildcards in paths, more than one file or folder in `get` and `put` (use a folder).

## Add a server

Never ask the user for a password. Save the address, then let the user finish it in their own terminal:

```
firesend add web mia@example.com --json
```

Then tell the user to type `firesend login web`. It shows the server's fingerprint, asks if they trust it, asks for the password without showing it, and signs in once to test. Until then every command on this server is refused with `HOST_KEY_UNKNOWN`.

`HOST_KEY_MISMATCH` means the key changed. Stop and tell the user.

## Commands

{{commandsMd}}

## Options

| Option | Meaning |
|---|---|
{{optionsMd}}

## Sync file

`firesend sync --config firesend.yaml`. JSON with the same names works too. Unknown settings are an error. `ignore_globs` is refused (not supported yet); `conflict_policy`, `schedule` and `delta_sync` are read but have no effect.

```yaml
{{yaml}}
```

## Messages

| Text | Meaning, and what to do |
|---|---|
{{errorsMd}}

## Example: deploy a folder safely

```powershell
$plan = firesend sync ./site web:/var/www --dry-run --json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw "could not compare the folders" }
$plan.entries | Where-Object actionKind -ne Identical | Select-Object actionKind, relativePath
# show this to the user, then:
firesend sync ./site web:/var/www --json
if ($LASTEXITCODE -ne 0) { throw "not everything was sent" }
```

On Linux:

```sh
set -e
firesend sync ./site web:/var/www --dry-run --json > plan.json
# show the user what is in plan.json, then:
firesend sync ./site web:/var/www --json
```
