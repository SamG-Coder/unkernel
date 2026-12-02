// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// The launcher's apps: system windows, Windows (Win32) apps, and GPU/Direct3D diagnostics.
import gl from "./gl/index.ts";
import system from "./system/index.ts";
import win32 from "./win32/index.ts";
import type { App, Group } from "./types.ts";

export const GROUPS: Group[] = [system, win32, gl];
/** Every app, hidden ones too, in the groups' order. */
export const APPS: App[] = GROUPS.flatMap((g) => g.apps);
