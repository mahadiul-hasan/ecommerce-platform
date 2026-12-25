# @platform/contracts

Shared contract constants and types for Node.js services. Private package;
services pin an exact version.

- `PERMISSIONS` / `Permission` — canonical RBAC names, always `resource:action`.
- `ROLES` / `ROLE_PERMISSIONS` — role constants and their default permission bundles.
- Event types (`UserRegisteredEvent`, `ProductCreatedEvent`, ...) mirroring
  `master/contracts/events/*.json`. The JSON Schema is the wire contract;
  keep this package in sync when schemas change.

```ts
import { PERMISSIONS, EVENT_TYPES } from "@platform/contracts";
```
