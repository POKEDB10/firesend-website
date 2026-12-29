# FireSend

FireSend copies, edits and syncs files on servers over SFTP, FTPS, FTP, WebDAV and S3. Free. It is an app for Windows and a command, `firesend`, for Windows and Linux.

## Step 1: pick your way

1. You have tools named `firesend_...`: use them. Read {{ai}}/mcp
2. You can run commands on the user's computer: use the commands below.
3. You can only chat: explain the app. Read {{ai}}/gui

## Step 2: the commands

`web` is the name of a saved server. Always write `NAME:` before a path on the server.
Copy and sync go from left to right: first where the files are, then where they go.

| Job | Type this |
|---|---|
| Is it installed? | `firesend --version` |
| Install on Windows (PowerShell) | `{{installWindows}}` |
| Install on Linux | `{{installLinux}}` |
| See the saved servers | `firesend servers --json` |
| Save a new server: name `web`, user `mia`, address `example.com` | `firesend add web mia@example.com --json` |
| Save a new server: name `game`, user `leo`, address `play.example.com`, port 2022 | `firesend add game leo@play.example.com:2022 --json` |
| Save a server that is not SFTP. Kinds: `ftps`, `ftp`, `webdav`, `s3` | `firesend add shop mia@ftp.example.com --protocol ftps --json` |
| Forget a saved server | `firesend remove web --json` |
| List a folder | `firesend ls web:/var/www --json` |
| Download a file or folder | `firesend get web:/var/www/site.zip ./here/ --json` |
| Upload a file or folder | `firesend put ./site.zip web:/var/www/ --json` |
| Upload only new and newer files of a folder | `firesend sync ./site web:/var/www --json` |
| Download only new and newer files of a folder | `firesend sync web:/var/www ./site --json` |
| Only show what a sync would do | `firesend sync ./site web:/var/www --dry-run --json` |
| Make the server's folder an exact copy of the local one (deletes extra files on the server). Show the plan first | `firesend sync ./site web:/var/www --delete --dry-run --json` |
| Make the local folder an exact copy of the server's one (deletes extra local files). Show the plan first | `firesend sync web:/var/www ./site --delete --dry-run --json` |
| Do it, after the user said yes | the same line without `--dry-run` |
| Copy a file from one server to another | `firesend relay web:/a.tar backup:/a.tar --json` |
| Delete (no undo, asks nothing) | `firesend rm web:/var/www/old --json` |

Exit code 0: all done. 1: not all done, the reason is on standard error.
More about each command, and what to do about an error: {{ai}}/cli

## Rules

- Never ask for a password. After `firesend add`, tell the user to type `firesend login web` in their own terminal. It asks them for the password.
- Ask the user before you install, delete, or sync with `--delete`.
- `HOST_KEY_UNKNOWN`: the user has not signed in yet. Tell them to type `firesend login web`.
- `HOST_KEY_MISMATCH`: stop. Tell the user that the server's key changed.
- Use only what these pages show. Nothing else exists.

## Does not work

The `firesend_...` tools on servers that are not SFTP (the commands work). macOS, ARM, Alpine Linux. The app on Linux (the command works there).

Download links and checksums: {{ai}}/download
Page for people: {{site}}
