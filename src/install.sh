#!/bin/sh
# FireSend command line for Linux. Install or update it with:
#   curl -fsSL {{site}}/install.sh | sh
# It downloads one file, checks it and puts it in ~/.local/bin (as root: /usr/local/bin). No root needed.
set -eu

fail() { echo "FireSend: $1" >&2; exit 1; }

get() { # address, file
    if command -v curl >/dev/null 2>&1; then curl -fsSL --retry 3 -o "$2" "$1"
    elif command -v wget >/dev/null 2>&1; then wget -qO "$2" "$1"
    else fail "curl or wget is needed."; fi
}

main() {
    url='{{cliLinuxUrl}}'
    sha='{{cliLinuxSum}}'
    [ "$(uname -s)" = Linux ] || fail "this is the installer for Linux. On Windows, run in PowerShell: irm {{site}}/install.ps1 | iex"
    case "$(uname -m)" in x86_64 | amd64) ;; *) fail "there is no version for $(uname -m) yet, only for 64-bit Intel and AMD." ;; esac
    for need in tar gzip sha256sum; do command -v $need >/dev/null 2>&1 || fail "$need is needed."; done
    if [ "$(id -u)" = 0 ]; then dir=/usr/local/bin; else dir="$HOME/.local/bin"; fi

    tmp=$(mktemp -d)
    trap 'rm -f "$tmp/cli.tar.gz" "$tmp/firesend" "$tmp/LICENSE.txt"; rmdir "$tmp"' EXIT
    echo "Downloading FireSend {{version}} ({{cliLinuxSize}}) ..."
    get "$url" "$tmp/cli.tar.gz" || fail "the download failed. Nothing was changed."
    echo "$sha  $tmp/cli.tar.gz" | sha256sum -c - >/dev/null 2>&1 || fail "the downloaded file is not the right one (checksum). Nothing was changed."
    tar -xzf "$tmp/cli.tar.gz" -C "$tmp" firesend LICENSE.txt
    chmod 755 "$tmp/firesend"
    version=$("$tmp/firesend" --version 2>/dev/null) || fail "the program does not start on this system. It needs glibc {{glibc}} or newer: Ubuntu 22.04, Debian 12, Fedora 35, RHEL 9 or later. Alpine is not supported. Nothing was changed."

    # First next to the old one, then swapped in one step: a firesend that runs is not disturbed.
    mkdir -p "$dir"
    cp "$tmp/firesend" "$dir/.firesend-new"
    mv -f "$dir/.firesend-new" "$dir/firesend"
    echo "Installed: $version, in $dir"

    case ":$PATH:" in
        *":$dir:"*)
            first=$(command -v firesend || true)
            [ "$first" -ef "$dir/firesend" ] || echo "Note: 'firesend' still starts another copy, $first."
            ;;
        *)
            # shellcheck disable=SC2016 # $HOME and $PATH belong into the file as they are
            line='export PATH="$HOME/.local/bin:$PATH"'
            case "${SHELL:-}" in
                */zsh) rc="${ZDOTDIR:-$HOME}/.zshrc" ;;
                */bash) rc="$HOME/.bashrc" ;;
                */fish) rc="$HOME/.config/fish/config.fish"; line='fish_add_path "$HOME/.local/bin"' ;;
                *) rc="$HOME/.profile" ;;
            esac
            mkdir -p "$(dirname "$rc")"
            grep -qxF "$line" "$rc" 2>/dev/null || printf '\n# FireSend command line\n%s\n' "$line" >>"$rc"
            echo "Open a new terminal, or run this once in the current one:"
            echo "  $line"
            ;;
    esac
    echo "Try: firesend --help      Guide: {{site}}/cli"
}

main
