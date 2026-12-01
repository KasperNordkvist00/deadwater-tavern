#!/usr/bin/env bash
# Publish the game to GitHub Pages (the gh-pages branch holds just the public/ folder).
# Every publish stamps a new version on the script links, so browsers fetch fresh files
# instead of running an old copy, and shows the version on the main screen.
set -euo pipefail
cd "$(dirname "$0")/.."
V=$(date -u +%y%m%d.%H%M)
sed -i -E "s#(src=\"js/[a-z]+\.js)(\?v=[0-9.]+)?\"#\1?v=$V\"#g; s#<div id=\"ver\">[^<]*</div>#<div id=\"ver\">v$V</div>#" public/index.html
git add -A
git commit -q -m "Publish v$V" || true
git push -q origin HEAD
git subtree split --prefix public -b ghp-tmp >/dev/null
git push -q -f origin ghp-tmp:gh-pages
git branch -D -q ghp-tmp
echo "published v$V"
