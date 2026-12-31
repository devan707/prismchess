#!/bin/bash
# usage: get.sh hash name
cd /mnt/project-files/ludo-prism-chess/raw
curl -sSf -o "$2.webp" "https://storage.googleapis.com/ludo-assets/$1.webp" && file "$2.webp" | cut -c1-90
