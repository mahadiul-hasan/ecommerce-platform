/**
 * Canonical RBAC permission names, always in "resource:action" form.
 * Every service authorizes against these constants; never invent ad-hoc
 * permission strings inside a service. Add new permissions here first,
 * publish a new library version, then consume it.
 */
export const PERMISSIONS = {
  // Users & profiles
  USER_READ: "user:read",
  USER_UPDATE: "user:update",
  USER_DELETE: "user:delete",
  USER_MANAGE: "user:manage", // admin: list/disable/role changes

  // Stores (vendors). Store-scoped: actor must also belong to the store.
  STORE_CREATE: "store:create",
  STORE_READ: "store:read",
  STORE_UPDATE: "store:update",
  STORE_DELETE: "store:delete",
  STORE_APPROVE: "store:approve", // admin: activate/suspend
  STORE_MEMBER_MANAGE: "store_member:manage",

  // Catalog
  PRODUCT_CREATE: "product:create",
  PRODUCT_READ: "product:read",
  PRODUCT_UPDATE: "product:update",
  PRODUCT_DELETE: "product:delete",
  CATEGORY_CREATE: "category:create",
  CATEGORY_READ: "category:read",
  CATEGORY_UPDATE: "category:update",
  CATEGORY_DELETE: "category:delete",

  // Inventory
  INVENTORY_READ: "inventory:read",
  INVENTORY_UPDATE: "inventory:update",

  // Cart & checkout
  CART_READ: "cart:read",
  CART_UPDATE: "cart:update",
  ORDER_CREATE: "order:create",
  ORDER_READ: "order:read",
  ORDER_UPDATE: "order:update", // status transitions (seller/admin)
  ORDER_CANCEL: "order:cancel",

  // Payment — Cash on Delivery only for now, behind an adapter interface.
  PAYMENT_READ: "payment:read",
  PAYMENT_COLLECT: "payment:collect", // mark COD collected
  PAYMENT_REFUND: "payment:refund",
  PAYOUT_READ: "payout:read",
  PAYOUT_MANAGE: "payout:manage",

  // Shipping
  SHIPPING_READ: "shipping:read",
  SHIPPING_UPDATE: "shipping:update",

  // Promotions
  PROMOTION_CREATE: "promotion:create",
  PROMOTION_READ: "promotion:read",
  PROMOTION_UPDATE: "promotion:update",
  PROMOTION_DELETE: "promotion:delete",

  // Reviews
  REVIEW_CREATE: "review:create",
  REVIEW_READ: "review:read",
  REVIEW_MODERATE: "review:moderate",

  // Notifications & media
  NOTIFICATION_READ: "notification:read",
  NOTIFICATION_SEND: "notification:send",
  MEDIA_UPLOAD: "media:upload",
  MEDIA_DELETE: "media:delete",

  // Per-store AI agent (later phase)
  AI_AGENT_MANAGE: "ai_agent:manage",
  AI_AGENT_CHAT: "ai_agent:chat",

  // Admin / analytics
  ANALYTICS_READ: "analytics:read",
  ADMIN_ACCESS: "admin:access",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const ALL_PERMISSIONS: readonly Permission[] = Object.values(PERMISSIONS);

const PERMISSION_SET: ReadonlySet<string> = new Set(ALL_PERMISSIONS);

export function isPermission(value: string): value is Permission {
  return PERMISSION_SET.has(value);
}
