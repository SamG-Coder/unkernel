// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
import type { TerminalApp } from "../types.ts";

export default {
	id: "win32-notepad",
	title: "Notepad",
	desc: "Windows Notepad GUI editor via Wine + Xwayland",
	icon: { svg: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h6M9 16h6"/>' },
	colors: ["#2563eb", "#1e3a8a"],
	needs: { wayland: true },
	packages: { win32: [] },
	commands: ["winrun --gui notepad.exe"],
} satisfies TerminalApp;
