#!/bin/bash
set -euo pipefail

PORT="${PORT:-3080}"
HOST="${HOST:-0.0.0.0}"

while [[ $# -gt 0 ]]; do
  case $1 in
    -p|--port)
      PORT="$2"
      shift 2
      ;;
    -h|--host)
      HOST="$2"
      shift 2
      ;;
    *)
      echo "Unknown argument: $1"
      exit 1
      ;;
  esac
done

echo "=== Goodz-Web3D Static Server ==="
echo "HOST: $HOST"
echo "PORT: $PORT"
echo ""

echo "Installing server dependencies..."
npm install --omit=dev

echo "Starting server..."
node --import tsx index.ts --host "$HOST" --port "$PORT"
