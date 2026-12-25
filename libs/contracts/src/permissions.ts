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

  // Inventory (Phase 2). Store-scoped: actor must also belong to the store.
  INVENTORY_READ: "inventory:read",
  INVENTORY_UPDATE: "inventory:update",
  INVENTORY_ADJUST: "inventory:adjust", // manual stock adjustment with reason
  INVENTORY_RESERVE: "inventory:reserve", // reserve/release/confirm (checkout flow)

  // Cart & checkout (Phase 2). Clients send ids + quantities only, never prices.
  CART_READ: "cart:read",
  CART_UPDATE: "cart:update",
  CART_WRITE: "cart:write", // add/update/remove/clear/merge cart items
  ORDER_CREATE: "order:create",
  ORDER_READ: "order:read", // store-scoped seller view / admin
  ORDER_READ_OWN: "order:read_own", // customer reading their own orders
  ORDER_UPDATE: "order:update", // status transitions (seller/admin)
  ORDER_UPDATE_STATUS: "order:update_status",
  ORDER_CANCEL: "order:cancel",

  // Payment — adapter-based (COD first). Amounts are computed server-side
  // from the order; clients never send an amount to initiate a payment.
  PAYMENT_READ: "payment:read",
  PAYMENT_INITIATE: "payment:initiate",
  PAYMENT_COLLECT: "payment:collect", // mark COD collected
  PAYMENT_CONFIRM_COLLECTION: "payment:confirm_collection", // COD cash collected
  PAYMENT_REFUND: "payment:refund",
  // Super admin only: create/update/enable/disable payment methods.
  // Provider keys are referenced by secret name, never returned in plaintext.
  PAYMENT_MANAGE_METHODS: "payment:manage_methods",
  PAYOUT_READ: "payout:read",
  PAYOUT_MANAGE: "payout:manage",

  // Shipping & delivery (Phase 2)
  SHIPPING_READ: "shipping:read",
  SHIPPING_UPDATE: "shipping:update",
  SHIPPING_MANAGE_ZONES: "shipping:manage_zones", // delivery zones + charges
  SHIPPING_ASSIGN: "shipping:assign", // assign a delivery person to a shipment
  // Delivery person: own assigned deliveries only; customer phone is
  // visible only while the delivery is active.
  DELIVERY_READ_OWN: "delivery:read_own",
  DELIVERY_UPDATE_STATUS: "delivery:update_status",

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
