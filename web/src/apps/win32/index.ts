// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
// The Windows (Win32) apps folder: Wine setup, Command Prompt, Notepad,
// Explorer, Wine Configuration, Task Manager, and Registry Editor.
import { defineGroup } from "../types.ts";
import cmd from "./cmd.ts";
import explorer from "./explorer.ts";
import notepad from "./notepad.ts";
import regedit from "./regedit.ts";
import setup from "./setup.ts";
import taskmgr from "./taskmgr.ts";
import winecfg from "./winecfg.ts";

export default defineGroup({
	id: "win32",
	title: "Windows",
	desc: "Win32 / Win64 applications via Wine + box64/WoW64",
	icon: { svg: '<path d="M3 4.5 11.2 3.3v7.9H3V4.5Zm9.6-1.4L21 2v9.2h-8.4V3.1ZM3 12.8h8.2v7.9L3 19.5v-6.7Zm9.6 0H21V22l-8.4-1.1v-8.1Z"/>' },
	colors: ["#0078d4", "#003974"],
}, [setup, cmd, notepad, explorer, winecfg, taskmgr, regedit]);
