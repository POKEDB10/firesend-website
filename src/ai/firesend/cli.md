# FireSend command line

> `firesend.exe`: list, download, upload, sync, copy between servers, delete, over SFTP. Version {{version}}. Version for people: {{site}}/cli

## In short

- Where: `%LOCALAPPDATA%\FireSend Desktop\firesend.exe` after the setup, or the CLI ZIP from [{{ai}}/download]({{ai}}/download). It is not on the PATH by itself.
- Always pass `--json` and `--profile "<name or id>"`. Without `--profile` a command works only while exactly one server is saved.
- Exit code: 0 = all work done, 1 = anything else. The JSON is on standard output, the reason for a failure on standard error (plain text, `Command failed: ...`).
- It never asks a question, so it never hangs waiting for one. That also means `rm` deletes at once.
- Not possible: adding a server by hand (use the app, or `import-ssh-config`), running shell commands on the server (use `ssh`), wildcards in paths, more than one file in `get` and `put` (use `sync`).

## First connection

An unknown server is refused with `HOST_KEY_UNKNOWN` and its fingerprint. `--accept-new` works only in a real terminal, not when you or a script run the command. So ask the user to connect once in the app, or to run this themself after comparing the fingerprint:

```powershell
firesend ls . --profile "My server" --hostkey SHA256:... --accept-new
```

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
$plan = firesend sync .\site /var/www --profile "My server" --dry-run --json | ConvertFrom-Json
if ($LASTEXITCODE -ne 0) { throw "could not compare the folders" }
$plan.entries | Where-Object actionKind -ne Identical | Select-Object actionKind, relativePath
# show this to the user, then:
firesend sync .\site /var/www --profile "My server" --json
if ($LASTEXITCODE -ne 0) { throw "not everything was sent" }
```
