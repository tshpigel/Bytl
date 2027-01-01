$ErrorActionPreference = "Stop"

$REPO = "https://github.com/tshpigel/Bytl.git"
$INSTALL_DIR = Join-Path $HOME ".bytl"

# Check dependencies
if (!(Get-Command deno -ErrorAction SilentlyContinue)) {
    Write-Host "Deno is required. Install it from https://deno.com"
    exit 1
}

if (!(Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "Git is required."
    exit 1
}

# Download or update repository
if (Test-Path (Join-Path $INSTALL_DIR ".git")) {
    git -C $INSTALL_DIR pull

    if ($LASTEXITCODE -ne 0) {
        throw "Failed to update Bytl."
    }
}
else {
    git clone $REPO $INSTALL_DIR

    if ($LASTEXITCODE -ne 0) {
        throw "Failed to download Bytl."
    }
}

# Install executable
deno install --global `
    --name bytl `
    --allow-read `
    --allow-write `
    --allow-run `
    (Join-Path $INSTALL_DIR "cli.ts")

if ($LASTEXITCODE -ne 0) {
    throw "Failed to install Bytl."
}

Write-Host "Bytl installed successfully!"
