# @platform/auth-client

JWT verification and authorization helpers for the gateway and Node.js
services. Private package; services pin an exact version.

- `verifyAccessToken(token, { secret | jwksUrl, issuer, audience })` —
  verifies via `jose` (HS256 shared secret locally, JWKS in production) and
  returns typed `AuthClaims` (`userId`, `role`, `permissions`, `storeIds`).
- `hasPermission` / `requirePermission` — RBAC checks against
  `resource:action` names from `@platform/contracts`.
- `requireStoreAccess(claims, storeId, permission, checker?)` — store-scope
  check; the default checker uses the `storeIds` claim, services can inject
  one backed by the store service's `CheckStoreAccess` RPC.

```ts
const claims = await verifyAccessToken(bearerToken(req.headers.authorization), {
  secret: process.env.JWT_SECRET,
});
await requireStoreAccess(claims, storeId, PERMISSIONS.PRODUCT_CREATE);
```
