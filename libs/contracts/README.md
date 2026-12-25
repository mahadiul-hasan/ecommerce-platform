# @platform/contracts

Shared contract constants and types for Node.js services. Private package;
services pin an exact version.

- `PERMISSIONS` / `Permission` — canonical RBAC names, always `resource:action`.
- `ROLES` / `ROLE_PERMISSIONS` — platform role constants (customer, seller,
  store staff, delivery person, admin, super admin) and their default
  permission bundles. `payment:manage_methods` is super admin only.
- `STORE_ROLES` / `STORE_ROLE_PERMISSIONS` — per-store role bundles
  (store owner / manager / staff / store delivery), scoped to one store.
- Event types (`UserRegisteredEvent`, `ProductCreatedEvent`, ...) mirroring
  `master/contracts/events/*.json`. The JSON Schema is the wire contract;
  keep this package in sync when schemas change.

```ts
import { PERMISSIONS, EVENT_TYPES } from "@platform/contracts";
```
