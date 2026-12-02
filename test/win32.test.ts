// SPDX-License-Identifier: MIT
// Copyright (C) 2026 SamG-Coder
// PE/COFF header inspection tests (js/core/win32.ts).
//
//   node --test test/win32.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
	inspectPeHeader,
	isPeFile,
	PE_MACHINE_AMD64,
	PE_MACHINE_ARM64,
	PE_MACHINE_I386,
	PE_SUBSYSTEM_CUI,
	PE_SUBSYSTEM_GUI,
} from "../js/core/win32.ts";

/** Build a minimal synthetic PE/COFF image header for testing. */
function makePe({
	peOffset = 0x80,
	machine = PE_MACHINE_AMD64,
	pe32Plus = true,
	subsystem = PE_SUBSYSTEM_CUI,
	characteristics = 0x0002, // IMAGE_FILE_EXECUTABLE_IMAGE
}: {
	peOffset?: number;
	machine?: number;
	pe32Plus?: boolean;
	subsystem?: number;
	characteristics?: number;
} = {}): Uint8Array {
	const optSize = pe32Plus ? 112 : 96;
	const buf = new Uint8Array(peOffset + 24 + optSize);
	const view = new DataView(buf.buffer);
	// DOS header: "MZ" + e_lfanew at 0x3c
	buf[0] = 0x4d;
	buf[1] = 0x5a;
	view.setUint32(0x3c, peOffset, true);
	// PE signature: "PE\0\0"
	buf[peOffset] = 0x50;
	buf[peOffset + 1] = 0x45;
	buf[peOffset + 2] = 0x00;
	buf[peOffset + 3] = 0x00;
	// COFF header
	view.setUint16(peOffset + 4, machine, true);
	view.setUint16(peOffset + 20, optSize, true);
	view.setUint16(peOffset + 22, characteristics, true);
	// Optional header: magic + subsystem (at offset 68 in both PE32 and PE32+)
	const optOff = peOffset + 24;
	view.setUint16(optOff, pe32Plus ? 0x020b : 0x010b, true);
	view.setUint16(optOff + 68, subsystem, true);
	return buf;
}

test("inspectPeHeader parses x86-64 (PE32+) console executable", () => {
	const pe = makePe({ machine: PE_MACHINE_AMD64, pe32Plus: true, subsystem: PE_SUBSYSTEM_CUI });
	assert.equal(isPeFile(pe), true);
	const info = inspectPeHeader(pe);
	assert.ok(info);
	assert.equal(info.arch, "amd64");
	assert.equal(info.machine, PE_MACHINE_AMD64);
	assert.equal(info.is64Bit, true);
	assert.equal(info.subsystemCode, PE_SUBSYSTEM_CUI);
	assert.equal(info.subsystem, "cui");
	assert.equal(info.isDll, false);
});

test("inspectPeHeader parses x86 (PE32) GUI executable", () => {
	const pe = makePe({ machine: PE_MACHINE_I386, pe32Plus: false, subsystem: PE_SUBSYSTEM_GUI });
	assert.equal(isPeFile(pe), true);
	const info = inspectPeHeader(pe);
	assert.ok(info);
	assert.equal(info.arch, "i386");
	assert.equal(info.machine, PE_MACHINE_I386);
	assert.equal(info.is64Bit, false);
	assert.equal(info.subsystemCode, PE_SUBSYSTEM_GUI);
	assert.equal(info.subsystem, "gui");
	assert.equal(info.isDll, false);
});

test("inspectPeHeader parses ARM64 GUI DLL", () => {
	const pe = makePe({
		peOffset: 0x100,
		machine: PE_MACHINE_ARM64,
		pe32Plus: true,
		subsystem: PE_SUBSYSTEM_GUI,
		characteristics: 0x2002, // IMAGE_FILE_DLL | IMAGE_FILE_EXECUTABLE_IMAGE
	});
	const info = inspectPeHeader(pe);
	assert.ok(info);
	assert.equal(info.arch, "arm64");
	assert.equal(info.is64Bit, true);
	assert.equal(info.subsystem, "gui");
	assert.equal(info.isDll, true);
});

test("inspectPeHeader rejects non-PE and truncated buffers", () => {
	assert.equal(isPeFile(new Uint8Array([0x7f, 0x45, 0x4c, 0x46])), false); // ELF
	assert.equal(inspectPeHeader(new Uint8Array([0x7f, 0x45, 0x4c, 0x46])), null);
	assert.equal(inspectPeHeader(new Uint8Array(10)), null);

	// MZ header with out-of-bounds e_lfanew
	const badOffset = new Uint8Array(64);
	badOffset[0] = 0x4d;
	badOffset[1] = 0x5a;
	new DataView(badOffset.buffer).setUint32(0x3c, 0x1000, true);
	assert.equal(isPeFile(badOffset), false);
	assert.equal(inspectPeHeader(badOffset), null);

	// MZ header with corrupted PE signature
	const badSig = makePe();
	badSig[0x80] = 0x4e; // "NE" instead of "PE"
	assert.equal(isPeFile(badSig), false);
	assert.equal(inspectPeHeader(badSig), null);
});
