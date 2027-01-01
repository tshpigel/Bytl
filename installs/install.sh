#!/bin/bash
set -e

REPO="https://github.com/tshpigel/Bytl.git"
INSTALL_DIR="$HOME/.local/share/bytl"

# Check dependencies
if ! command -v deno &> /dev/null; then
    echo "Deno is required. Install it from https://deno.com"
    exit 1
fi

if ! command -v git &> /dev/null; then
    echo "Git is required."
    exit 1
fi

# Download or update repository
if [ -d "$INSTALL_DIR/.git" ]; then
    git -C "$INSTALL_DIR" pull
else
    git clone "$REPO" "$INSTALL_DIR"
fi

# Install executable
deno install --global \
    --name bytl \
    --allow-read \
    --allow-write \
    --allow-run \
    "$INSTALL_DIR/installs/cli.ts"

echo "Bytl installed successfully!"
