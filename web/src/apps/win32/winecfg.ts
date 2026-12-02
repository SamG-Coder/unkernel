// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
import type { TerminalApp } from "../types.ts";

export default {
	id: "win32-winecfg",
	title: "Wine Config",
	desc: "Configure Windows version, DLL overrides, audio, and graphics",
	icon: { svg: '<circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="2"/><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M12 3v3m0 12v3M3 12h3m12 0h3m-2.6-6.4-2.1 2.1M7.7 16.3l-2.1 2.1m0-12.8 2.1 2.1m8.6 8.6 2.1 2.1"/>' },
	colors: ["#7c3aed", "#3b0764"],
	needs: { wayland: true },
	packages: { win32: [] },
	commands: ["winrun --gui winecfg.exe"],
} satisfies TerminalApp;
