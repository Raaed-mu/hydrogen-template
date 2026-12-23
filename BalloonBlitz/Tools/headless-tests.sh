#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/HeadlessTests"
dotnet test --nologo --logger "console;verbosity=normal" "$@"
