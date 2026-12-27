# FireSend MCP server

> Lets an assistant list, read, edit, transfer and sync files on the SFTP servers a user saved in FireSend. Server name `firesend-mcp-server`, version {{version}}, {{toolCount}} tools. Version for people: {{site}}/mcp

## Connect

Command: `firesend`, arguments: `mcp --stdio`. It is part of the command line, for Windows and Linux:

- Windows (PowerShell): `{{installWindows}}`
- Linux (x86_64, glibc {{glibc}} or newer): `{{installLinux}}`

The Windows app brings its own copy: `%LOCALAPPDATA%\FireSend Desktop\firesend.exe`.

- In the Windows app: under Settings, Advanced, "AI assistants (MCP)", "Set up an app".
- `firesend mcp install claude` (Claude Desktop), or `cursor`, `windsurf`, `vscode`, `copilot`, `antigravity`
- Claude Code, in PowerShell: `claude mcp add firesend '--' (Get-Command firesend).Source mcp --stdio`
- Claude Code, on Linux: `claude mcp add firesend -- "$(command -v firesend)" mcp --stdio`
- Codex: the same lines with `codex` instead of `claude`
- By hand; give the full path of the program as `command`, so that no other file named `firesend` can be started in its place (VS Code uses the key `servers` and needs `"type": "stdio"`):

```json
{ "mcpServers": { "firesend": { "command": "/home/mia/.local/bin/firesend", "args": ["mcp", "--stdio"] } } }
```

- Over HTTP: `firesend mcp --http 127.0.0.1:41920`, POST JSON-RPC to `/mcp` with `Content-Type: application/json` and `Authorization: Bearer TOKEN`. TOKEN comes from the variable `FIRESEND_MCP_TOKEN` or the file named in `FIRESEND_MCP_TOKEN_FILE`; with neither, a random one is printed to standard error. Only this PC can reach it.

The app the assistant runs in must be started again after the setup.

## Add a server

`firesend_add_connection` with `name`, `host`, `username` and maybe `port` saves the address. **Never ask for the password**: there is no field for it. Then tell the user what `next_step` says: they type `firesend login NAME` in a terminal, or open the server in the app. They see the fingerprint, trust it and enter the password there; you can't do that for them. Until then the server is refused with `HOST_KEY_UNKNOWN`. Commands on a server you added stay off until the user ticks them in the app. A server that is saved already can't be added a second time by you.

## What you may do

The user sets this for each server, or "read only" for all of them at once (in the app, or with `firesend mcp access read-only`). `firesend_list_profiles` shows what counts as `mcp_policy.accessMode`. With "read only" for all, tools that change something on this computer are refused too. Never try to turn it off yourself: `firesend mcp access read-write` is for the user to type, and is refused from a script.

| accessMode | You can |
|---|---|
| `disabled` | nothing, the server is hidden |
| `read_only` | list, read, search, preview |
| `read_write_no_delete` (default) | also write, upload, download, rename, chmod, sync without deletes |
| `full_access` | also delete, after a preview |

- `firesend_exec_command` also needs `allow_remote_exec: true` on the connection ("Let FireSend run commands on this server", ticked by default for servers the user added). It is not limited to folders or to "no deletes": **ask the user before a command that changes or deletes anything.**
- The user can limit you to one server folder and one local folder.
- Always refused: private keys, `authorized_keys`, `.pem`, `.pfx`, `.p12`, `.kdbx`, `.env` files (`.env.example` is fine), anything in `.ssh`.
- Files on the PC can only go to the Recycle Bin, and only if the user switched that on.
- A refusal is a decision of the user. Say what was refused and which setting it is. Don't look for a way around it.

## How to work

1. `firesend_list_profiles`: take the `id` (or the name, if only one server has it) as `profile_id`.
2. Look before you change: `firesend_list_remote_dir`, `firesend_read_remote_file`.
3. Edit an existing text file with `firesend_patch_remote_file`: exact search and replace, all or nothing, up to 4 MiB. `firesend_write_remote_file` replaces the whole file.
4. Whole folders: `firesend_sync_preview`, show the user the counts, then `firesend_sync_apply` with its `plan_id` and `confirmation_token`.
5. Deletes: `firesend_delete_preview`, ask the user, then `firesend_delete_remote` with the same paths and the token (valid for 5 minutes).
6. Transfers answer "running" when they take longer than `wait_timeout_ms`. Ask `firesend_get_transfer_status` with the `transfer_id`.

Good to know:

- `next_cursor` in an answer means there is more: call again with `cursor`.
- `remote_path` of `firesend_upload` and `local_destination` of `firesend_download` are **folders**; the file keeps its name.
- `firesend_rename_batch` replaces a file that already has the new name. Check first.
- Commands end after 15 seconds and return the last 32 KiB of their output. Start long jobs in the background on the server.
- Read-only calls may run side by side.

## Tools

Kind: *reads* changes nothing, *changes* writes or starts a transfer, *destructive* can lose data. Arguments in **bold** are required.

{{toolTable}}

## Resources and prompts

- `firesend://status`, `firesend://profiles`, `firesend://queue/active`, `sftp://{profile_id}/{+remote_path}`, `firesend://transfers/{transfer_id}`
- Prompts: `firesend_server_audit` (`profile_id`) checks a server; more are in `prompts/list`.

## Errors

| Text | Meaning, and what to do |
|---|---|
| `HOST_KEY_UNKNOWN` | the user has not trusted this server yet: they connect once, in the app or with `firesend login NAME` in a terminal (see Add a server) |
| `HOST_KEY_MISMATCH` | the server shows another key than before. Stop and tell the user; it may be an attack or a new server |
| `Remote execution is disabled for profile` | the user unticked "Let FireSend run commands on this server" in this connection |
| `Profile policy is ReadWriteNoDelete` | deletes are not allowed: "Full access" in the settings would allow them |
| `Access to sensitive remote path denied` | a protected file, see above |
