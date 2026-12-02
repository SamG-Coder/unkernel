// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
import type { TerminalApp } from "../types.ts";

export default {
	id: "win32-cmd",
	title: "Command Prompt",
	desc: "Windows cmd.exe console shell inside Wine",
	icon: { svg: '<path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M4 6h16v12H4zM8 10l2.5 2L8 14m4 0h4"/>' },
	colors: ["#1e293b", "#090d16"],
	terminal: "window",
	packages: { win32: [] },
	commands: ["winrun --console cmd.exe"],
} satisfies TerminalApp;
