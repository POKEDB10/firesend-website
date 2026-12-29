# firesend: the command

Version {{version}}. Windows and Linux (x86_64, glibc {{glibc}} or newer).

## Rules that hold for every command

1. Write the server's name and a colon before a path on the server: `web:/var/www`. A path without a name is on this computer.
2. `web:/var/www` starts at the top of the server. `web:site` starts in the folder the user lands in after signing in.
3. Add `--json`. The answer is then JSON on standard output, and nothing is ever asked.
4. Exit code 0: all done. 1: not all done. The reason is one line on standard error.
5. Put a path with spaces in quotes: `"web:/my files/a.txt"`.

## Install

- Windows (PowerShell): `{{installWindows}}`
- Linux: `{{installLinux}}`

Ask the user first. No administrator needed. The same line updates it. In the terminal that is open already, it may need its full path: `$env:LOCALAPPDATA\Programs\FireSend CLI\firesend.exe`, or `~/.local/bin/firesend`.

## Add a server

1. You: `firesend add NAME USER@ADDRESS --json`, for example `firesend add web mia@example.com --json`. With a port: `firesend add web mia@example.com:2022 --json`
   Not SFTP: `firesend add shop mia@ftp.example.com --protocol ftps --json`. Kinds: `ftp`, `ftps`, `ftps-implicit`, `webdav`, `webdav-http`, `s3`, `s3-http`. With S3 the user name is the access key.
2. The user, in their own terminal: `firesend login web`. They check the server's key and type the password. You can't do this step.
3. You: `firesend ls web: --json` to see that it works.

## Commands

| Command | Good to know |
|---|---|
| `firesend servers` | the saved servers, also those from the app |
| `firesend ls web:/dir` | `type`: `f` file, `d` folder. Not below the folder |
| `firesend get web:/dir/a.txt ./here/` | file or folder. Without a second path: into the current folder |
| `firesend put ./a.txt web:/dir/` | file or folder. A file with the same name is replaced |
| `firesend sync ./site web:/dir` | uploads only new and newer files |
| `firesend sync web:/dir ./site` | downloads only new and newer files |
| `firesend sync ./site web:/dir --delete` | also deletes on the right what is not on the left. First with `--dry-run` |
| `firesend rm web:/dir/old` | file or folder, at once, no undo. Look with `ls` first |
| `firesend relay a:/x.tar b:/x.tar` | one file from server to server |
| `firesend watch web:/dir` | prints changes until it is stopped |
| `firesend remove web` | forgets the saved server. Nothing is deleted on it |
| `firesend status` | version, number of servers |

`firesend sync ./site web:/dir --mode twoway` goes both ways.
`--dry-run` shows the plan and changes nothing. It works for `sync`, `put` and `get`, not for `rm`.

Every command with all options and an example of its JSON: {{ai}}/commands

## Send a folder safely

1. `firesend sync ./site web:/var/www --dry-run --json`
2. Tell the user the numbers in `totals`, and each entry with `actionKind` `Conflict` or `DeleteExtraneous`. Wait for a yes.
3. `firesend sync ./site web:/var/www --json`
4. Exit code 0: done. Otherwise read `failed` and tell the user.

## Errors

| Text | What to do |
|---|---|
| `HOST_KEY_UNKNOWN` | tell the user to type `firesend login web` |
| `HOST_KEY_MISMATCH` | stop. The server's key changed. The user must ask the server's admin |
| `Which server?` | write the name before the path: `web:/dir` |
| `There is no saved server` | look at `firesend servers --json` |
| `does not exist on the server` | look with `firesend ls` |
| `SHA-256 unverified (size matched)` | only a warning. The file arrived with the right size |

## Not possible

Running a command on the server (use `ssh`). `*` in paths. Several files in one `get` or `put` (use the folder).
