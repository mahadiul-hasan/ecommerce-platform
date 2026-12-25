#!/usr/bin/env bash
# Generate language bindings from contracts/*.proto.
# Each service repo normally runs its own generation in CI; this script is a
# reference for the expected tooling and output locations.
# Requires: buf (https://buf.build) OR protoc with the relevant plugins.
set -euo pipefail
cd "$(dirname "$0")/.."

if command -v buf >/dev/null 2>&1; then
  echo "buf found: run 'buf generate' inside each service repo with its own buf.gen.yaml."
elif command -v protoc >/dev/null 2>&1; then
  echo "protoc found. Example (Go auth service):"
  echo "  protoc -I contracts --go_out=../ecommerce-auth-service/gen --go-grpc_out=../ecommerce-auth-service/gen contracts/auth.proto contracts/common.proto"
  echo "Example (TypeScript, using ts-proto):"
  echo "  protoc -I contracts --plugin=protoc-gen-ts_proto=./node_modules/.bin/protoc-gen-ts_proto --ts_proto_out=../ecommerce-api-gateway/src/gen contracts/*.proto"
else
  echo "Neither buf nor protoc found. Install buf: https://buf.build/docs/installation" >&2
  exit 1
fi
