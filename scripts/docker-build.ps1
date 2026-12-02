# SPDX-License-Identifier: MIT
# Build unkernel (Win32 Edition) inside the Linux Docker builder from Windows PowerShell.
#
# Examples:
#   .\scripts\docker-build.ps1                    # full build (./setup.sh)
#   .\scripts\docker-build.ps1 --check            # verify container toolchain
#   .\scripts\docker-build.ps1 shell              # interactive bash shell in /work
#   .\scripts\docker-build.ps1 kernel/build.sh distro win32
param(
	[Parameter(ValueFromRemainingArguments = $true)]
	[string[]]$CommandArgs
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$ImageName = "unkernel-win32-builder"

Write-Host "==> Checking Docker daemon..." -ForegroundColor Cyan
docker info | Out-Null
if ($LASTEXITCODE -ne 0) {
	Write-Error "Docker daemon is not reachable. Start Docker Desktop (Linux containers) and try again."
	exit 1
}

Write-Host "==> Building Linux builder image ($ImageName)..." -ForegroundColor Cyan
docker build -f (Join-Path $RepoRoot "Dockerfile.build") -t $ImageName $RepoRoot
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

if ($CommandArgs.Count -eq 0) {
	$Cmd = @("./setup.sh")
} elseif ($CommandArgs[0] -eq "--check") {
	$Cmd = @("./setup.sh", "--check")
} elseif ($CommandArgs[0] -eq "shell") {
	$Cmd = @("bash")
} else {
	$Cmd = $CommandArgs
}

Write-Host "==> Running in container: $($Cmd -join ' ')" -ForegroundColor Cyan
docker run --rm -it `
	-v "${RepoRoot}:/work" `
	-w /work `
	$ImageName @Cmd
exit $LASTEXITCODE
