// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
// Minimal PE/COFF (Portable Executable) header parser for Win32 binaries.
// Used by the CLI, SDK, and browser UI to recognize Windows .exe/.dll files,
// detect their target CPU architecture (i386 / amd64 / arm64), and distinguish
// console (CUI) from graphical (GUI) subsystems.

export const PE_MACHINE_I386 = 0x014c;
export const PE_MACHINE_AMD64 = 0x8664;
export const PE_MACHINE_ARM64 = 0xaa64;

export const PE_SUBSYSTEM_GUI = 2;
export const PE_SUBSYSTEM_CUI = 3;

export type PeArch = "i386" | "amd64" | "arm64" | "unknown";
export type PeSubsystem = "gui" | "cui" | "native" | "efi" | "unknown";

export interface PeInfo {
	machine: number;
	arch: PeArch;
	is64Bit: boolean;
	isDll: boolean;
	subsystemCode: number;
	subsystem: PeSubsystem;
}

const IMAGE_FILE_DLL = 0x2000;
const OPT_MAGIC_PE32 = 0x010b;
const OPT_MAGIC_PE32_PLUS = 0x020b;

function u16le(b: Uint8Array, off: number): number {
	return b[off]! | (b[off + 1]! << 8);
}

function u32le(b: Uint8Array, off: number): number {
	return (b[off]! | (b[off + 1]! << 8) | (b[off + 2]! << 16) | (b[off + 3]! << 24)) >>> 0;
}

/** True when `bytes` starts with a valid DOS MZ header pointing to a PE\0\0 signature. */
export function isPeFile(bytes: Uint8Array): boolean {
	return inspectPeHeader(bytes) !== null;
}

/** Parse the PE/COFF header from the start of a Windows executable, or return null if not a PE file. */
export function inspectPeHeader(bytes: Uint8Array): PeInfo | null {
	if (bytes.length < 0x40) return null;
	if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return null; // "MZ"
	const peOff = u32le(bytes, 0x3c);
	if (peOff < 0x40 || peOff + 24 > bytes.length) return null;
	if (bytes[peOff] !== 0x50 || bytes[peOff + 1] !== 0x45 || bytes[peOff + 2] !== 0 || bytes[peOff + 3] !== 0) return null; // "PE\0\0"

	const coffOff = peOff + 4;
	const machine = u16le(bytes, coffOff);
	const optSize = u16le(bytes, coffOff + 16);
	const characteristics = u16le(bytes, coffOff + 18);
	const arch: PeArch =
		machine === PE_MACHINE_I386 ? "i386" :
		machine === PE_MACHINE_AMD64 ? "amd64" :
		machine === PE_MACHINE_ARM64 ? "arm64" :
		"unknown";

	let is64Bit = machine === PE_MACHINE_AMD64 || machine === PE_MACHINE_ARM64;
	let subsystemCode = 0;
	const optOff = coffOff + 20;
	if (optSize >= 70 && optOff + 70 <= bytes.length) {
		const magic = u16le(bytes, optOff);
		if (magic === OPT_MAGIC_PE32) is64Bit = false;
		else if (magic === OPT_MAGIC_PE32_PLUS) is64Bit = true;
		subsystemCode = u16le(bytes, optOff + 68);
	}

	const subsystem: PeSubsystem =
		subsystemCode === PE_SUBSYSTEM_GUI ? "gui" :
		subsystemCode === PE_SUBSYSTEM_CUI ? "cui" :
		subsystemCode === 1 ? "native" :
		subsystemCode >= 10 && subsystemCode <= 13 ? "efi" :
		"unknown";

	return {
		machine,
		arch,
		is64Bit,
		isDll: (characteristics & IMAGE_FILE_DLL) !== 0,
		subsystemCode,
		subsystem,
	};
}
