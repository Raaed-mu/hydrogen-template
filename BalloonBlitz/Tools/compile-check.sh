#!/usr/bin/env bash
# Compiles every assembly definition against the installed editor's real assemblies. No licence needed.
set -euo pipefail
UNITY_DATA="${1:-/opt/unity/Editor/Data}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/Tools/out"; mkdir -p "$OUT"
LIB="$(ls -d "$UNITY_DATA"/Resources/PackageManager/ProjectTemplates/libcache/com.unity.template.urp-blank-*/ScriptAssemblies)"
NUNIT="$UNITY_DATA/Resources/PackageManager/BuiltInPackages/com.unity.ext.nunit/net472/unity-custom/nunit.framework.dll"
CSC="$(ls "$UNITY_DATA"/DotNetSdk/sdk/*/Roslyn/bincore/csc.dll)"
export DOTNET_ROOT="$UNITY_DATA/DotNetSdk"
STD=(); for f in "$UNITY_DATA"/NetStandard/ref/2.1.0/*.dll "$UNITY_DATA"/NetStandard/compat/2.1.0/shims/*/*.dll; do STD+=("-r:$f"); done
ENGINE=(); for f in "$UNITY_DATA"/Managed/UnityEngine/UnityEngine*.dll; do ENGINE+=("-r:$f"); done
EDITOR=(); for f in "$UNITY_DATA"/Managed/UnityEngine/UnityEditor*.dll; do EDITOR+=("-r:$f"); done
PKG=(); for n in UnityEngine.UI Unity.InputSystem Unity.RenderPipelines.Universal.Runtime Unity.RenderPipelines.Core.Runtime UnityEngine.TestRunner UnityEditor.TestRunner; do PKG+=("-r:$LIB/$n.dll"); done
build() { # name dir extra...
  local name="$1" dir="$2"; shift 2
  local src; mapfile -t src < <(find $dir -name '*.cs')
  "$DOTNET_ROOT/dotnet" "$CSC" -nologo -noconfig -nostdlib+ -target:library -langversion:9.0 -warn:4 -warnaserror- -nowarn:1701,1702,0649 \
    -define:"UNITY_6000_7_OR_NEWER;ENABLE_INPUT_SYSTEM;UNITY_INCLUDE_TESTS;UNITY_ANDROID;${DEFS:-}" "${STD[@]}" "$@" -out:"$OUT/$name.dll" "${src[@]}"
  echo "OK  $name (${#src[@]} files)"
}
S="$ROOT/Assets/Scripts"; T="$ROOT/Assets/Tests"
DEFS="" build BalloonBlitz.Core "$S/Core"
DEFS="" build BalloonBlitz.ProceduralArt "$S/ProceduralArt" -r:"$OUT/BalloonBlitz.Core.dll"
GAME=(-r:"$OUT/BalloonBlitz.Core.dll" -r:"$OUT/BalloonBlitz.ProceduralArt.dll")
RT="$(find "$S" -mindepth 1 -maxdepth 1 -type d ! -name Core ! -name ProceduralArt ! -name Editor | tr '\n' ' ')"
DEFS="" build BalloonBlitz.Runtime "$RT" "${GAME[@]}" "${ENGINE[@]}" "${PKG[@]:0:4}"
GAME+=(-r:"$OUT/BalloonBlitz.Runtime.dll")
DEFS="UNITY_EDITOR;UNITY_EDITOR_WIN" build BalloonBlitz.Editor "$S/Editor" "${GAME[@]}" "${ENGINE[@]}" "${EDITOR[@]}" "${PKG[@]:0:4}"
DEFS="UNITY_EDITOR" build BalloonBlitz.Tests.EditMode "$T/EditMode" "${GAME[@]:0:2}" "${ENGINE[@]}" "${EDITOR[@]}" "${PKG[@]:4}" -r:"$NUNIT"
DEFS="UNITY_EDITOR" build BalloonBlitz.Tests.PlayMode "$T/PlayMode" "${GAME[@]}" "${ENGINE[@]}" "${PKG[@]:4}" -r:"$NUNIT"
