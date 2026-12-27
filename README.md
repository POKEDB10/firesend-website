# FireSend website

Plain files, no packages. `public/` is the finished site. `site.mjs` builds it (needs Node 20 or newer).

| Command | What it does |
|---|---|
| `node site.mjs` | builds `public/` |
| `node site.mjs add "Test release 7" setup.exe portable.zip cli.zip cli-linux-x64.tar.gz` | adds a version. Size and checksum are read from your files. The newest one goes to the top, the others move to "Older versions" |
| `node site.mjs fetch` | looks for the files on Rootz and GitHub, fills in the links, hides dead ones, builds |
| `node site.mjs test` | checks the script |

## A new version
1. `node site.mjs add "Name" <files>`, then write what is new under `notes` in `releases.json`.
2. Upload the same files, with the same names, to Rootz and to a GitHub release.
3. `node site.mjs fetch` (GitHub does this for you every 6 hours, see below).

The order under `hosts` in `releases.json` decides which place the big button uses. The others are shown as backups.
If the first one loses the file, the next one takes over at the next `fetch`.
A file counts only if its name and size are those of your own file (GitHub also tells the checksum, so that is compared too).

## Where the downloads are
- **Rootz**: make an API key in its dashboard. On this PC: `$env:ROOTZ_KEY = '...'` before `fetch`. On GitHub: repository, Settings, Secrets and variables, Actions, new secret `ROOTZ_KEY`. Never write the key into a file of this folder: whoever has it can delete your files.
- **GitHub** (the backup): attach the files to a release in the same repository. If they lie in another one, put `"repo": "owner/name"` into its line in `releases.json`.
- **Any other place**: add `{ "id": "mega", "name": "Mega" }` to `hosts`, and the address of each file to its `links` by hand.

## Put it online (Cloudflare, free)
1. **GitHub**: put this folder into a public repository, with the files of this folder at the top level. Under Settings, Secrets and variables, Actions, add the secret `ROOTZ_KEY`.
2. **Downloads**: attach the files to a release in the same repository, and upload the same files to Rootz. The page "Actions" shows the search for them; the links are saved in `releases.json`.
3. **Cloudflare**: dashboard, Workers & Pages, create, import the repository. Name: `firesend` (the same as in `wrangler.jsonc`). Build command: `node site.mjs`. Leave the deploy command as it is.
4. Your own address: in the settings of the new Worker, under Domains.

After that, each change in the repository is online by itself.
If new links are saved but the site does not change, press "Retry build" in Cloudflare.
GitHub stops the 6-hour timer after 60 days without a change in the repository; one click on "Enable workflow" starts it again. A new release starts the search in any case.

Another web server works too: copy `public` into its web folder.

## The install commands
`src/install.ps1` and `src/install.sh` are what people run with one line. The build writes the address and checksum of the newest command line files into them, so a new release needs no change there.

## Two versions of each page
`firesend.pokedb.site/cli` is for people, `ai.pokedb.site/firesend/cli` says the same as Markdown for AI assistants. `worker.js` looks who asks and sends assistants to theirs.
The command guide is written once, in `src/commands.json`, `options.json`, `errors.json` and `tools.json`; both versions are made from it. The other texts for assistants are in `src/ai/`.

## Change something
Text: `src/pages/` (first line of each file: title | description). Look: `src/style.css`. Pictures: `src/img/`. Then `node site.mjs`.
