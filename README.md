<h1 align="center"><img alt="unkernel" src="assets/logo-wordmark.svg" width="400"></h1>

**A stripped, Win32-focused Linux-on-WebAssembly kernel built to run Windows (`.exe` / `.msi` / `.bat`) programs in the browser or Node.js.**

Forked from [`pithings/unkernel`](https://github.com/pithings/unkernel) and refocused on running Windows applications via **Wine + Box64/WoW64**, with non-Windows subsystems and bloat stripped out.

## What This Fork Does

- **Dedicated `win32` guest distro** (`guest/distro/win32/`):
  - Registers PE (`MZ`) binaries directly in Linux `binfmt_misc` (`:win32:M::MZ::/usr/local/libexec/kw-wine:`) so Windows `.exe` files can be executed directly from the shell, CLI, or SDK.
  - Inspects PE/COFF headers automatically to distinguish **ARM64 PE** (native Wine) vs **x86/x86-64 PE** (Box64 + Wine64/WoW64), and **GUI** (auto-routed to Wayland/`wland` + Xwayland) vs **Console (CUI)** (attached directly to terminal stdio).
  - Provides `winrun` (`--setup`, `--gui`, `--console`, `--info`) for running `.exe`, `.msi`, `.bat`, and `.cmd` files.
- **First-class CLI & SDK Win32 API**:
  - CLI: `node js/cli.ts ./app.exe [args...]` or `--exe ./app.exe` auto-mounts the host directory at `/mnt/winhost`, inspects the PE header, and executes the program in the `win32` guest.
  - SDK: `vm.runExe(guestPath, args, opts)` + zero-dependency PE/COFF inspector (`inspectPeHeader`, `isPeFile`).
  - Browser desktop (`web/`): drag-and-drop any `.exe`/`.msi`/`.bat`/`.cmd` onto the page to upload and launch it with one click, plus built-in Win32 launcher apps (`Win32 Setup`, `Command Prompt`, `Notepad`, `Explorer`, `Wine Config`, `Task Manager`, `Registry Editor`) and Direct3D 12 / OpenGL / Vulkan GPU test apps.

## What Was Kept vs. Stripped

### Kept (Required for Win32 Programs)
- **Core VM & JIT**: Linux 7.x `arch/wasm` kernel (UP + SMP) with real MMU and Zig `kwemu` AArch64 Wasm JIT.
- **Display & Input**: `kwfb` framebuffer, `kwinput` evdev keyboard/mouse/tablet, `kwshm` zero-copy shared memory, Wayland (`wland`) & Xwayland (`xwayland-satellite`) for Windows GUI windows.
- **3D GPU Acceleration**:
  - OpenGL (`gl/` virglrenderer on WebGL2) for WineD3D / DirectX 9–11.
  - Vulkan (`vk/` kwvk + Naga SPIR-V→WGSL on WebGPU) for DXVK / vkd3d-proton / Direct3D 12.
- **Audio**: `kwsnd` playback & microphone capture (ALSA / Web Audio) for Windows audio.
- **Storage & Networking**: `kwblk` (EROFS read-only root + persistent ext4 `/data` overlay in OPFS/IndexedDB), `9p` host filesystem mounts, `vsock`, and `kwnet` (host sockets in Node / Wisp in browser).

### Stripped (Non-Windows Bloat Removed)
- **Hardware passthrough**: Bluetooth (`kwbt`), USB (`kwusb`), Camera/V4L2 (`kwcam`), Serial (`kwserial`).
- **Video decode offload**: VA-API (`va/`).
- **VPN / Containers / Unused kernel subsystems**: Tailscale VPN, WASI guest runner (`kwwasi`), Docker shims, Kubernetes/netfilter/iptables/conntrack/cgroups/BPF device cgroups/FUSE/SquashFS kernel config & patches.
- **Non-Windows distros & apps**: Alpine Linux distro, Linux developer shims (`claude`, `opencode`, `node`, `bun`, `uv`, `fx`), `docs/`, and non-Windows web launcher categories (browsers, agents, Linux desktop/tools/media/games).

## Quick Start

### Run a Windows Program from the CLI (Node.js >= 24)

```sh
# Direct positional execution (auto-mounts host folder to /mnt/winhost)
node js/cli.ts ./hello.exe --arg1

# Explicit --exe flag (with persistent /data disk so Wine installs once)
node js/cli.ts --data win32-data.img --exe ./app.exe -- /help

# Interactive Win32 guest shell
node js/cli.ts --data win32-data.img
```

Inside the guest shell:

```sh
winrun --setup          # Install Wine + Box64 and initialize ~/.wine prefix
winrun notepad.exe      # Launch GUI app on the Wayland/Xwayland desktop
winrun --console cmd.exe /c ver
winrun --info ./app.exe # Inspect PE architecture and subsystem
```

### Use from JavaScript / TypeScript

```ts
import { createKernel, fetchDistro, inspectPeHeader, nodeFs } from "unkernel";
import { readFileSync } from "node:fs";

const info = inspectPeHeader(readFileSync("./hello.exe"));
console.log(info); // { arch: "amd64", is64Bit: true, subsystem: "cui", isDll: false, ... }

const vm = await createKernel({
  distro: await fetchDistro("win32"),
  mounts: { "/mnt/winhost": nodeFs(".") },
});

const res = await vm.runExe("/mnt/winhost/hello.exe", ["--version"], { console: true });
console.log(res.stdout);
await vm.stop();
```

## Building from Source (Linux or Windows via Docker)

Compiling the Linux-Wasm kernel, Zig `kwemu`, and `win32.erofs` image requires a Linux toolchain (Clang/LLVM 22, Zig 0.16, Node 24+, e2fsprogs, Rust `wasm32-unknown-unknown`).

### On Windows (Docker Desktop)

Start **Docker Desktop** (Linux containers) and run:

```powershell
# Verify container toolchain
.\scripts\docker-build.ps1 --check

# Full build (kwemu, kernel UP+SMP, base bundle, win32.erofs, Vulkan translator)
.\scripts\docker-build.ps1

# Or open an interactive Linux shell inside the build container
.\scripts\docker-build.ps1 shell
```

### On Linux / macOS

```sh
# Native Linux build
./setup.sh

# Or via Docker
./scripts/docker-build.sh
```

### JavaScript / Web Development & Tests

```sh
pnpm install
pnpm typecheck
pnpm typecheck:web
pnpm test:win32
pnpm dev          # Start browser UI at http://localhost:8080/
```

## License & Credits

- Original `unkernel` by Pooya Parsa (`pithings/unkernel`), MIT (JS/TS SDK, web, tests) and GPL-2.0 (Linux kernel patches & guest tools). See [LICENSE](LICENSE), [LICENSE-MIT](LICENSE-MIT), and [THIRD-PARTY.md](THIRD-PARTY.md).
- Built on Linux, `linux-wasm`, Zig, Wine, Box64, virglrenderer, Mesa, Naga/WebGPU, `wland`, `wterm`, and Debian.
