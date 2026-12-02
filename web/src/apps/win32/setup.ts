// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
import type { TerminalApp } from "../types.ts";

export default {
	id: "win32-setup",
	title: "Wine Setup",
	desc: "Install box64 + Wine64 (WoW64) and initialize ~/.wine",
	icon: { svg: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>' },
	colors: ["#0ea5e9", "#0c4a6e"],
	needs: { net: true },
	packages: { win32: [] },
	commands: ["winrun --setup", "echo 'Wine prefix ready (~/.wine). Drop any .exe onto the page or run: winrun app.exe'"],
} satisfies TerminalApp;
