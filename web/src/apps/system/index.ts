// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// The page's own apps (kind "page"): Terminal, Browser, Settings, and System.
import { defineGroup } from "../types.ts";
import browser from "./browser.ts";
import settings from "./settings.ts";
import system from "./system.ts";
import terminal from "./terminal.ts";

export default defineGroup({ id: "system", title: "System", desc: "The page's own apps", inline: true }, [terminal, browser, settings, system]);
