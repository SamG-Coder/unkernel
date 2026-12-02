// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
import type { TerminalApp } from "../types.ts";

export default {
	id: "win32-regedit",
	title: "Registry Editor",
	desc: "Windows Registry Editor (regedit.exe) for ~/.wine",
	icon: { svg: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 6h7v5H4zm9 0h7v5h-7zM4 13h7v5H4zm9 0h7v5h-7z"/>' },
	colors: ["#06b6d4", "#164e63"],
	needs: { wayland: true },
	packages: { win32: [] },
	commands: ["winrun --gui regedit.exe"],
} satisfies TerminalApp;
