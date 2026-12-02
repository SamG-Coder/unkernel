// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
import type { TerminalApp } from "../types.ts";

export default {
	id: "win32-taskmgr",
	title: "Task Manager",
	desc: "Windows Task Manager for Wine processes",
	icon: { svg: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M3 12h4l2.5-6 4 12 2.5-6H21"/>' },
	colors: ["#10b981", "#064e3b"],
	needs: { wayland: true },
	packages: { win32: [] },
	commands: ["winrun --gui taskmgr.exe"],
} satisfies TerminalApp;
