#!/usr/bin/env bash
# Updates Nibify: the newest from GitHub, then the installer. "Update nibify" in Spotify's top bar opens this in
# Terminal (install.sh makes it the answer to nibify: links); it can be run by hand too:
#   bash scripts/update.command
# (all in one function: bash reads a script as it goes, and git pull may change this one)
main() {
  set -euo pipefail
  trap 'printf "\033[31mNibify was not updated (see above).\033[0m\n"' ERR
  cd "$(dirname "$0")/.."
  export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.spicetify"
  printf '\033[36m-> Getting the newest Nibify\033[0m\n'
  git pull --ff-only
  bash scripts/install.sh
}
main "$@"
exit
