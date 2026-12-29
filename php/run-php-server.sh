#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
echo "Starting PHP Built-in Server at http://localhost:8080 ..."
php -S localhost:8080
