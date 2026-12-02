// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// The SDK from source, bound to the browser page's kernel, GL renderer, and Vulkan translator.
import { createKernelOn, type CreateKernelOptions, type KernelHandle, type KernelInstance, type WorkerOption } from "../../js/core/instance.ts";
import type { WorkerKernel } from "../../js/core/worker-host.ts";
import { webPlatform } from "../../js/web/platform.ts";
import { glUrl, kernelSmpUrl, kernelUrl, vkShaderUrl } from "virtual:unkernel-kernel";

export * from "../../js/core/index.ts";
export { DEFAULT_MEMORY_FALLBACK_MIB, autoMemoryMiB } from "../../js/web/memory.ts";
export { DATA_DISK_NAME, DataDiskSpaceError, dataDiskInfo, fenceDataDisk, importDataDisk, openDataDisk, openDistroDisk, resetDataDisk } from "../../js/web/disk.ts";
export type { DataDiskBackend, DataDiskInfo } from "../../js/web/disk.ts";
export { opfsAvailable, opfsBlocker } from "../../js/web/opfs.ts";
export { createAudioOut } from "../../js/web/audio.ts";
export { createAudioIn } from "../../js/web/audio-in.ts";
export { webCpuBlocker } from "../../js/web/cpu.ts";

export { kernelSmpUrl, kernelUrl, glUrl, vkShaderUrl };

const platform = webPlatform(kernelUrl, glUrl ? { module: glUrl } : undefined, vkShaderUrl ? {
	shaderWasm: vkShaderUrl,
	load: async () => {
		const [host, shader] = await Promise.all([import("../../js/core/vk-host.ts"), import("../../js/core/vk-shader.ts")]);
		return { VkRenderer: host.VkRenderer, loadVkShader: shader.loadVkShader as (wasm: never) => Promise<unknown> };
	},
} : undefined);

export function createKernel(opts: CreateKernelOptions & { worker: true }): Promise<WorkerKernel>;
export function createKernel(opts?: CreateKernelOptions & { worker?: false }): Promise<KernelInstance>;
export function createKernel(opts?: CreateKernelOptions & WorkerOption): Promise<KernelHandle>;
export function createKernel(opts: CreateKernelOptions & WorkerOption = {}): Promise<KernelHandle> {
	return createKernelOn(platform, opts);
}
