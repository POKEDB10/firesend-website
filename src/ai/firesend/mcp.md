# FireSend tools (MCP)

{{toolCount}} tools named `firesend_...` that work on the servers the user saved. Version {{version}}.

## Not connected yet?

1. Install the command. Windows (PowerShell): `{{installWindows}}`. Linux: `{{installLinux}}`
2. Connect it:
   - Claude Code, Windows PowerShell: `claude mcp add firesend '--' (Get-Command firesend).Source mcp --stdio`
   - Claude Code, Linux: `claude mcp add firesend -- "$(command -v firesend)" mcp --stdio`
   - Codex: the same line with `codex` instead of `claude`
   - Others: `firesend mcp install NAME`, with `claude` (Claude Desktop), `cursor`, `windsurf`, `vscode`, `copilot` or `antigravity`
   - By hand: `{ "mcpServers": { "firesend": { "command": "/home/mia/.local/bin/firesend", "args": ["mcp", "--stdio"] } } }`. Use the full path. VS Code: key `servers`, and add `"type": "stdio"`.
3. The user starts the assistant again.

## Which tool for which job

`profile_id` is the server: its id or name from the first line.

| Job | Tool |
|---|---|
| See the servers, and what you may do | `firesend_list_profiles` |
| Save a new server | `firesend_add_connection`, then tell the user what `next_step` says |
| List a folder | `firesend_list_remote_dir` |
| Find files | `firesend_search_files` |
| Read a text file | `firesend_read_remote_file` |
| Change a few lines | `firesend_patch_remote_file` |
| Write a whole file | `firesend_write_remote_file` |
| Upload, download | `firesend_upload`, `firesend_download`. The target is a **folder** |
| Is a transfer finished? | `firesend_get_transfer_status` with its `transfer_id` |
| Sync a folder | 1. `firesend_sync_preview` 2. show the user the numbers 3. `firesend_sync_apply` with `plan_id` and `confirmation_token` |
| Delete | 1. `firesend_delete_preview` 2. ask the user 3. `firesend_delete_remote` with the same paths and the token (good for 5 minutes) |
| Run a command | `firesend_exec_command`. It ends after 15 seconds |

All tools: {{ai}}/tools

## Rules

- Never ask for a password. No tool has a field for it. The user types `firesend login NAME` in a terminal, or connects in the app.
- Ask the user before you delete, before a sync that deletes, and before a command that changes something.
- `next_cursor` in an answer: there is more. Call the tool again with `cursor`.
- `firesend_rename_batch` replaces a file that has the new name already. Look first.
- A refusal is the user's decision. Say what was refused. Don't look for a way around it.

## What you may do

The user sets it. `firesend_list_profiles` shows it as `accessMode`:

| accessMode | You may |
|---|---|
| `disabled` | nothing |
| `read_only` | look |
| `read_write_no_delete` | look and change, not delete (the start setting) |
| `full_access` | also delete |

Always refused: private keys, `.env` files, anything in `.ssh`.

## Errors

| Text | What to do |
|---|---|
| `HOST_KEY_UNKNOWN` | the user must sign in once: `firesend login NAME`, or in the app |
| `HOST_KEY_MISMATCH` | stop. The server's key changed. Tell the user |
| `Remote execution is disabled for profile` | the user has switched commands off for this server |
| `Profile policy is ReadWriteNoDelete` | you may not delete here. The user can allow it: Settings, Advanced, AI assistants (MCP) |
| `Access to sensitive remote path denied` | a protected file |
