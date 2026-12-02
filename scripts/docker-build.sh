#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Build unkernel (Win32 Edition) inside the Linux Docker builder.
#
# Examples:
#   ./scripts/docker-build.sh                    # full build (./setup.sh)
#   ./scripts/docker-build.sh --check            # verify container toolchain
#   ./scripts/docker-build.sh shell              # interactive bash shell
#   ./scripts/docker-build.sh kernel/build.sh distro win32
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
IMAGE="unkernel-win32-builder"

docker build -f "$ROOT/Dockerfile.build" -t "$IMAGE" "$ROOT"

if [ $# -eq 0 ]; then
	set -- ./setup.sh
elif [ "$1" = "shell" ]; then
	set -- bash
fi

exec docker run --rm -it -v "$ROOT:/work" -w /work "$IMAGE" "$@"
