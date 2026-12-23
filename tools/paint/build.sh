#!/bin/sh
# Repaints Chalk Court. Usage: build.sh players juno,zuri | cards juno,zuri | courts | bits
# Needs gcc, node, git and: pip install numpy scipy opencv-python-headless pillow trimesh embreex fast-simplification cairocffi
set -e; cd "$(dirname "$0")"; mkdir -p work
[ -d "${MAKEHUMAN:-makehuman}" ] || git clone --depth 1 https://github.com/makehumancommunity/makehuman.git makehuman
[ -f cloth.so ] || gcc -O3 -march=native -ffast-math -shared -fPIC -o cloth.so cloth.c -lm
[ -f knife.so ] || gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC -o knife.so knife.c -lm
all=$(node -e "console.log(Object.keys(require('./bodies.json')).join())")
case "$1" in
  players) python3 build_player.py "${2:-$all}"; node reach.mjs ;;
  cards) python3 cards.py "${2:-$all}" ;;
  courts) python3 rims.py; python3 places.py; python3 courts.py ;;
  bits) python3 bits.py ;;
  *) sed -n 2,3p build.sh; exit 1 ;;
esac
