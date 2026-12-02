// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
import type { TerminalApp } from "../types.ts";

export default {
	id: "win32-explorer",
	title: "Explorer",
	desc: "Windows Explorer / virtual desktop via Wine + Xwayland",
	icon: { svg: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 6h6l2 2h10v11H3z"/>' },
	colors: ["#eab308", "#854d0e"],
	needs: { wayland: true },
	packages: { win32: [] },
	commands: ["winrun --gui explorer.exe /desktop=Win32,1280x800"],
} satisfies TerminalApp;
