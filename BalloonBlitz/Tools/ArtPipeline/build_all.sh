#!/usr/bin/env bash
# Rebuilds every model and texture in Assets/Art from licensed sources. Needs Blender 5.3 and Python 3 with numpy and pillow.
set -euo pipefail
cd "$(dirname "$0")/../.."; BLENDER="${BLENDER:-blender}"; D="$PWD/Tools/ArtPipeline/sources"
export BB_SOURCES="$D/src" BB_PH="$D/ph" BB_WORK="$PWD/Tools/ArtPipeline/work"; mkdir -p "$BB_WORK"
[ -d "$D/src" ] || python3 -I Tools/ArtPipeline/fetch_sources.py "$D"
b() { local s="$1"; shift; "$BLENDER" -b --factory-startup --disable-autoexec --python-exit-code 1 -P "Tools/ArtPipeline/$s" -- "$@"; }
for c in coastline thunderbolt dunehopper; do b build_cars.py $c; done
python3 Tools/ArtPipeline/paint_textures.py
for f in frond grass banana leaves flowers palms; do b build_foliage.py $f; done
b build_plants.py all; b build_buildings.py BeachBungalow; b build_props.py all; b build_sky.py all; b build_world.py all; b verify_exports.py all
for s in straight corner jungle; do b render_gameplay.py Docs/Screenshots/gameplay_$s.png $s 1600 36; done
