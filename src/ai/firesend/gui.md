# FireSend: the app for Windows

For Windows 10 and 11, 64-bit. This PC is on the left, the server on the right. Give the user one step at a time.

## Install

1. Open {{site}} and press "Download for Windows".
2. Start the file. If Windows says "Windows protected your PC": press "More info", then "Run anyway". (FireSend is not signed. To check the file first: {{site}}/download#check)
3. Press Install.

## Connect

1. The user needs the server's address, user name, port and password. The hosting company or game panel shows them, often under "SFTP".
2. Type them in and press Connect. "Server type" stays on SFTP unless the user was told FTP, FTPS, WebDAV or S3. The port is usually 22.
3. The first time FireSend asks whether to trust the server's key. Say yes if it is the user's own server.

## Where is it?

| The user wants to | Tell them |
|---|---|
| upload | drag from the left to the right, or from Windows Explorer to the right |
| download | drag from the right to the left |
| edit a file | double-click it on the right. Ctrl+S sends it back |
| pause, retry, see errors | the area at the bottom: Queue, Failed, Completed |
| keep two folders the same | bottom area, Sync. It shows a list before it does anything |
| check a file for damage | right-click it, "Compare with the server" |
| type commands on the server | bottom area, Terminal |
| limit the speed | Settings, Advanced, Transfers |
| change colours | Settings, Appearance |
| decide what an AI may do | Settings, Advanced, AI assistants (MCP) |

## Problems

| The user says | Answer |
|---|---|
| sign-in fails | wrong user, password or port. Game panels have their own SFTP password. After a wrong password wait 30 seconds |
| the key has **changed** | stop. Ask the server's admin before going on |
| I have FTP, FTPS, WebDAV or S3 | choose it under "Server type" in the connection form. SFTP is better when the server offers it |
| the terminal does nothing on my game server | normal, such servers have no terminal. Files still work |
| it is slower than my internet | the server's own line and limits count too |

## Update, repair, remove

- Update: FireSend asks by itself. Or run the new setup over the old one. Servers and settings stay.
- Repair or remove: run the setup again, or use Windows Settings, Apps. When removing, the box that also deletes saved servers and settings is ticked. Files the user downloaded always stay.
Source code (GPL): https://github.com/POKEDB10/FireSend-App
