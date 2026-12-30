# How this website works

Plain files, no packages. `public/` is the finished site. `site.mjs` builds it (needs Node 20 or newer).

| Command | What it does |
|---|---|
| `node site.mjs` | builds `public/` |
| `node site.mjs add "Test release 7" setup.exe portable.zip cli.zip cli-linux-x64.tar.gz` | adds a version. Size and checksum are read from your files. The newest one goes to the top, the others move to "Older versions" |
| `node site.mjs fetch` | looks for the files on GitHub, lets Rootz copy what it does not have, fills in the links, hides dead ones, builds |
| `node site.mjs tell` | tells Bing and other search engines that the pages changed (GitHub does this after each change) |
| `node site.mjs test` | checks the script |
| `check.mjs` | opens the live site in real browsers (Firefox, Safari, iPhone) and runs the install commands on fresh computers: Actions, "Try it everywhere", Run workflow |

## A new version
1. `node site.mjs add "Name" <files>`, then write what is new under `notes` in `releases.json`.
2. Attach the same files, with the same names, to a GitHub release. Rootz gets its copy from there.
3. GitHub looks for the files after each push and every 6 hours (`node site.mjs fetch`). Until it has found them the site goes on with the version before.

Every button starts the download at once. Rootz' own address (`rootz.so/d/...`) is a page with another button, so ours is `/get/<file name>`: `worker.js` leads straight to the file. `fetch` saves those addresses in `rootz.json`; Rootz makes them for one day. When there is no fresh one, GitHub gives the file.
The order under `hosts` in `releases.json` decides which place the buttons use. The others are shown as backups.
If the first one loses the file, the next one takes over at the next `fetch`.
A file counts only if its name, size and checksum are those of your own file. Rootz tells no checksum, so each new file there is fetched once and compared.

## Where the downloads are
- **Rootz**: one folder called `FireSend`, without folders inside. File names: `FireSend-<version>-<date>-setup.exe`, `-portable.zip`, `-cli.zip`, `-cli-linux-x64.tar.gz`; never reuse a name. Make an API key in its dashboard settings. On this PC: `$env:ROOTZ_KEY = '...'` before `fetch`. On GitHub: repository, Settings, Secrets and variables, Actions, new secret `ROOTZ_KEY`. Never write the key into a file of this folder: whoever has it can delete your files.
- **GitHub** (the backup): attach the files to a release in the same repository. If they lie in another one, put `"repo": "owner/name"` into its line in `releases.json`.
- **Any other place**: add `{ "id": "mega", "name": "Mega" }` to `hosts`, and the address of each file to its `links` by hand.

## Put it online (Cloudflare, free)
1. **GitHub**: put this folder into a public repository, with the files of this folder at the top level. Under Settings, Secrets and variables, Actions, add the secret `ROOTZ_KEY`.
2. **Downloads**: attach the files to a release in the same repository. The page "Actions" shows the search for them; the links are saved in `releases.json`.
3. **Cloudflare**: dashboard, Workers & Pages, create, import the repository. Name: `firesend` (the same as in `wrangler.jsonc`). Build command: `node site.mjs`. Leave the deploy command as it is.
4. Your own address: in the settings of the new Worker, under Domains.

After that, each change in the repository is online by itself.
If new links are saved but the site does not change, press "Retry build" in Cloudflare.
GitHub stops the 6-hour timer after 60 days without a change in the repository; one click on "Enable workflow" starts it again. A new release starts the search in any case.

Another web server works too: copy `public` into its web folder.

## The install commands
`src/install.ps1` and `src/install.sh` are what people run with one line. The build writes the address and checksum of the newest command line files into them, so a new release needs no change there.

## Two versions of each page
`firesend.pokedb.site/cli` is for people, `ai.pokedb.site/firesend/cli` is a short version as Markdown for AI assistants. `worker.js` looks who asks and gives assistants theirs at both addresses.
The command guide is written once, in `src/commands.json`, `options.json`, `errors.json` and `tools.json`; both versions are made from it. For assistants they are the pages `/commands` and `/tools`; the short pages in `src/ai/` are written by hand, one job per page. `node site.mjs test` refuses them when they get long or name a command that does not exist.

## Change something
Text: `src/pages/` (first line of each file: title | description). Look: `src/style.css`. Pictures: `src/img/`. Then `node site.mjs`.
