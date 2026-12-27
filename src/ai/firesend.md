# FireSend, for AI assistants

> FireSend is a free SFTP client for Windows 10 and 11 (64-bit). It comes as an app (GUI), a command line (`firesend.exe`) and an MCP server for assistants (`firesend.exe mcp --stdio`). Current version: {{version}}, "{{title}}", {{date}}.

## Read next

| The user wants | Read |
|---|---|
| you to work with their server (list, read, edit, transfer, sync) | [{{ai}}/mcp]({{ai}}/mcp) |
| a script, a scheduled task, a terminal command | [{{ai}}/cli]({{ai}}/cli) |
| to click: install, connect, transfer, settings | [{{ai}}/gui]({{ai}}/gui) |
| a file to download, a checksum, a silent install | [{{ai}}/download]({{ai}}/download) |
| everything in one document | [{{ai}}/all]({{ai}}/all) |

Pages for people, to give to the user: {{site}} (features: {{site}}/features, help: {{site}}/help, command line: {{site}}/cli, assistants: {{site}}/mcp, download: {{site}}/download).

## Which one to use

1. Tools named `firesend_...` are available to you: use them (MCP). They keep to what the user allowed.
2. You have a terminal on the user's Windows PC, but no such tools: use the CLI, with `--json` and `--profile`.
3. You have neither: explain the steps in the app, or suggest connecting you through MCP.

All three share one list of saved servers per Windows user, and none of them shows you a password.

## Facts

- Protocol: SFTP (over SSH) only. FTP, FTPS, WebDAV and S3 are **not** supported yet. If the user has only an FTP login, say so.
- Systems: Windows 10 and 11, 64-bit. There is no public Linux or macOS version.
- Price: free, no account. License: GPL-3.0-or-later.
- Not code-signed: Windows SmartScreen may warn at the first start. Let the user compare the SHA-256 from the download page before "Run anyway".
- Sign-in: password, SSH key, keyboard-interactive with the saved password, SSH agent. Jump hosts work.
- Host keys: an unknown key is refused until the user trusts it. Never tell a user to accept a **changed** key without checking it with the server's admin.
- Transfers: written under a temporary name, compared (SHA-256 where the server runs commands, else by size), then renamed. The old file stays until then.
- Speed: files from 64 MiB on use several connections, many small files one stream. Measured on a test server 100 ms away: 1 GiB down in 11.7 s (one connection: 42.2 s), 2,000 small files down in 8.4 s (one by one: 69.0 s).
- Status: a test release. It is stable enough to try; suggest a backup before large syncs with deletes.

## Rules for you

- Show the plan of a sync (`--dry-run`, or `firesend_sync_preview`) before you run it, and ask before anything that deletes.
- Never ask the user to paste a password into the chat. They type it in the app.
- Don't invent options. What is not on these pages does not exist.
