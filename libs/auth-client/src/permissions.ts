import { AppError } from "@platform/common";
import type { Permission } from "@platform/contracts";
import type { AuthClaims } from "./jwt";

/** True when the claims carry the given "resource:action" permission. */
export function hasPermission(claims: AuthClaims, permission: Permission): boolean {
  return claims.permissions.includes(permission);
}

export function hasAnyPermission(
  claims: AuthClaims,
  permissions: readonly Permission[],
): boolean {
  return permissions.some((p) => hasPermission(claims, p));
}

export function hasAllPermissions(
  claims: AuthClaims,
  permissions: readonly Permission[],
): boolean {
  return permissions.every((p) => hasPermission(claims, p));
}

/** Throw AppError(FORBIDDEN) unless the permission is present. */
export function requirePermission(claims: AuthClaims, permission: Permission): void {
  if (!hasPermission(claims, permission)) {
    throw AppError.forbidden(`Missing permission: ${permission}`);
  }
}

/**
 * Store-scope check interface. The default implementation trusts the
 * storeIds claim (fast, slightly stale); services that need fresh
 * membership implement this against the store service's CheckStoreAccess
 * RPC instead.
 */
export interface StoreScopeChecker {
  canAccessStore(
    claims: AuthClaims,
    storeId: string,
    permission: Permission,
  ): Promise<boolean>;
}

export const claimStoreScopeChecker: StoreScopeChecker = {
  async canAccessStore(claims, storeId, permission) {
    if (claims.role === "admin" || claims.role === "super_admin") {
      return hasPermission(claims, permission);
    }
    return hasPermission(claims, permission) && claims.storeIds.includes(storeId);
  },
};

/** Throw AppError(FORBIDDEN) unless the actor may act on this store. */
export async function requireStoreAccess(
  claims: AuthClaims,
  storeId: string,
  permission: Permission,
  checker: StoreScopeChecker = claimStoreScopeChecker,
): Promise<void> {
  if (!(await checker.canAccessStore(claims, storeId, permission))) {
    throw AppError.forbidden(
      `Missing permission ${permission} for store ${storeId}`,
    );
  }
}
