#!/usr/bin/env bash
# Local development helper. Usage: ./scripts/dev.sh up|infra|down|ps|logs [service]
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "No .env found; copying .env.example (local placeholders only)."
  cp .env.example .env
fi

cmd="${1:-ps}"
case "$cmd" in
  infra) docker compose up -d postgres mongodb redis rabbitmq redpanda minio ;;
  up)    docker compose up -d --build ;;
  down)  docker compose down ;;
  ps)    docker compose ps ;;
  logs)  docker compose logs -f "${2:-}" ;;
  *) echo "Usage: $0 up|infra|down|ps|logs [service]" >&2; exit 1 ;;
esac
