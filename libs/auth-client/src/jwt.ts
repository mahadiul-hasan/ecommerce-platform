import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { AppError } from "@platform/common";
import type { Permission, Role } from "@platform/contracts";

/** Claims issued by the auth service in every access token. */
export interface AuthClaims {
  userId: string;
  email: string;
  role: Role;
  permissions: Permission[];
  /** Stores the user belongs to; required for store-scoped actions. */
  storeIds: string[];
  emailVerified: boolean;
}

export interface JwtVerifyOptions {
  /** Shared HS256 secret (local/small deployments). From env only. */
  secret?: string;
  /** JWKS endpoint of the auth service (preferred in production). */
  jwksUrl?: string;
  issuer?: string;
  audience?: string;
}

/**
 * Verify an access token and return typed claims.
 * Throws AppError(UNAUTHORIZED) on any failure — expired, bad signature,
 * malformed — without revealing which check failed.
 */
export async function verifyAccessToken(
  token: string,
  options: JwtVerifyOptions,
): Promise<AuthClaims> {
  let payload: JWTPayload;
  try {
    if (options.jwksUrl) {
      const jwks = createRemoteJWKSet(new URL(options.jwksUrl));
      ({ payload } = await jwtVerify(token, jwks, {
        issuer: options.issuer,
        audience: options.audience,
      }));
    } else if (options.secret) {
      const key = new TextEncoder().encode(options.secret);
      ({ payload } = await jwtVerify(token, key, {
        algorithms: ["HS256"],
        issuer: options.issuer,
        audience: options.audience,
      }));
    } else {
      throw new Error("JWT verification is not configured (secret or jwksUrl required)");
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("not configured")) throw err;
    throw AppError.unauthorized("Invalid or expired access token");
  }

  const userId = typeof payload.sub === "string" ? payload.sub : "";
  if (!userId) throw AppError.unauthorized("Invalid or expired access token");

  return {
    userId,
    email: typeof payload.email === "string" ? payload.email : "",
    role: (typeof payload.role === "string" ? payload.role : "customer") as Role,
    permissions: Array.isArray(payload.permissions)
      ? (payload.permissions.filter((p) => typeof p === "string") as Permission[])
      : [],
    storeIds: Array.isArray(payload.storeIds)
      ? payload.storeIds.filter((s): s is string => typeof s === "string")
      : [],
    emailVerified: payload.emailVerified === true,
  };
}

/** Extract a bearer token from an Authorization header value. */
export function bearerToken(authorizationHeader?: string | null): string {
  if (!authorizationHeader?.startsWith("Bearer ")) {
    throw AppError.unauthorized("Missing bearer token");
  }
  return authorizationHeader.slice("Bearer ".length).trim();
}
