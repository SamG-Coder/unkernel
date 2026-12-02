# SPDX-License-Identifier: GPL-2.0-or-later
# Copyright (C) 2026 SamG-Coder
# Default Win32 / Wine / Box64 environment variables for interactive shells.
[ -n "${WINEPREFIX+x}" ] || export WINEPREFIX="$HOME/.wine"
[ -n "${WINEDEBUG+x}" ] || export WINEDEBUG="-all"
[ -n "${WINEARCH+x}" ] || export WINEARCH="win64"
[ -n "${WINEESYNC+x}" ] || export WINEESYNC="1"
[ -n "${BOX64_NOBANNER+x}" ] || export BOX64_NOBANNER="1"
[ -n "${BOX64_LOG+x}" ] || export BOX64_LOG="0"
[ -n "${BOX64_DYNAREC_CALLRET+x}" ] || export BOX64_DYNAREC_CALLRET="1"
