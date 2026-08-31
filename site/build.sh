#!/bin/bash
# Rebuild site CSS: purge Tailwind + merge with themes.
# Run after any HTML class changes.
#
# Usage: ./build.sh

set -euo pipefail
cd "$(dirname "$0")"

echo "Rebuilding Tailwind..."
npx tailwindcss@3 -i css/tailwind-input.css -o css/tailwind.min.css --minify 2>&1 | tail -1

echo "Merging into site.css..."
cat css/tailwind.min.css css/themes.css > css/site.css

echo "Done: $(du -h css/site.css | cut -f1) ($(grep -c '{' css/site.css) rules)"
