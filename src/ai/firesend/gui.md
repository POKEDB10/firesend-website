# FireSend, the app

> Windows app with two lists side by side: this PC on the left, the server on the right. Version {{version}}. Version for people: {{site}}/features and {{site}}/help

## Install

1. Download the setup: [{{ai}}/download]({{ai}}/download). No administrator needed; it installs to `%LOCALAPPDATA%\FireSend Desktop`.
2. The file is not signed. If Windows shows "Windows protected your PC", compare the SHA-256 first, then "More info", "Run anyway".
3. Press Install. Running the setup again offers Update or Repair, Reinstall and Uninstall.

## Connect

1. Fill in the server address, user name, port (usually 22; game panels often use another one, shown next to the address) and a password or SSH key.
2. Press Connect. The first time FireSend shows the server's key and asks whether to trust it. Compare it with what the hosting company publishes.
3. Servers are saved after the first successful sign-in. Passwords go into the Windows password store.

## Where things are

| Task | Where |
|---|---|
| Upload, download | drag between the lists, or right-click; files from Windows Explorer can be dropped on the server's list |
| Progress, pause, retry | the area at the bottom: Queue, Failed, Completed |
| Edit a file on the server | double-click it; Ctrl+S sends it back |
| Sync a folder, or watch one | bottom area, Sync: shows every change before it does anything |
| Compare with the server by content | right-click a file, "Compare with the server" |
| Terminal | bottom area, Terminal (the server must allow a shell) |
| Settings | top bar, Settings. "Simple" shows the most used ones, "Advanced" all |
| Speed limits, parallel files | Settings, Advanced, Transfers |
| What assistants may do | Settings, Advanced, AI assistants (MCP) |
| Themes | Settings, Appearance: 12 themes, or make your own |

## Common problems

| The user says | Likely reason and answer |
|---|---|
| "It asks about a key" | normal at the first connection. If it says the key **changed**, stop and check with the server's admin |
| "Sign-in fails" | wrong port or user, or the server wants a key. Game panels have their own SFTP password. After a refused password FireSend waits 30 s before it tries the same one again |
| "I only have FTP" | not supported yet |
| "Nothing happens with commands on my game server" | correct: such panels have no shell. Files still work |
| "Upload is slower than my line" | the server's own line or its limit counts too; a server that allows one connection gets one |
| "Is my file damaged?" | right-click, "Compare with the server" |

## Not possible yet

FTP, FTPS, WebDAV, S3; Linux and macOS; opening RAR archives; saving two different sign-ins for a jump host and its target.

## Remove

Windows Settings, Apps, or the setup. The box "Also delete my saved servers, passwords, settings and history" is ticked by default. Downloaded files always stay.
