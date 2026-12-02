// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// Direct3D 12 (vkd3d), Vulkan (WebGPU), and OpenGL (WebGL2) diagnostic demos.
import { defineGroup } from "../types.ts";
import d3d12gears from "./d3d12gears.ts";
import d3d12triangle from "./d3d12triangle.ts";
import glmark2 from "./glmark2.ts";
import vkcube from "./vkcube.ts";

export default defineGroup({
	id: "gl",
	title: "Graphics / D3D12",
	desc: "Direct3D 12 (vkd3d), Vulkan (WebGPU), and OpenGL (WebGL2) checks",
	icon: { svg: '<g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4Z"/><path d="M4 7.4 12 12l8-4.6M12 12v9.2"/></g>' },
	colors: ["#8b5cf6", "#2e1065"],
}, [d3d12gears, d3d12triangle, vkcube, glmark2]);
