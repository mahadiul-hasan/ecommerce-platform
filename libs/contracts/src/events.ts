/**
 * Domain event types. These mirror the JSON Schemas in
 * master/contracts/events/*.json — keep both in sync; the schema is the
 * wire contract, this file is the TypeScript view of it.
 */

export interface EventEnvelope<TPayload> {
  eventId: string; // UUID; consumers dedupe on this
  eventType: string;
  occurredAt: string; // ISO 8601
  version: number;
  producer: string; // service name, e.g. "auth-service"
  payload: TPayload;
}

export interface UserRegisteredPayload {
  userId: string;
  email: string;
  fullName: string;
  role: "customer" | "seller" | "store_staff" | "admin" | "super_admin";
}
export type UserRegisteredEvent = EventEnvelope<UserRegisteredPayload> & {
  eventType: "user.registered";
  version: 1;
};

export type ProductStatus = "draft" | "active" | "paused" | "archived";

export interface ProductCreatedPayload {
  productId: string;
  storeId: string;
  categoryId?: string;
  name: string;
  slug: string;
  /** Integer minor units. Prices are server-side only. */
  priceMinor: number;
  currency: string;
  status: ProductStatus;
}
export type ProductCreatedEvent = EventEnvelope<ProductCreatedPayload> & {
  eventType: "product.created";
  version: 1;
};

export interface ProductUpdatedPayload {
  productId: string;
  storeId: string;
  categoryId?: string;
  name?: string;
  slug?: string;
  priceMinor?: number;
  currency?: string;
  status?: ProductStatus;
  changedFields: string[];
}
export type ProductUpdatedEvent = EventEnvelope<ProductUpdatedPayload> & {
  eventType: "product.updated";
  version: 1;
};

export type StoreStatus = "pending" | "active" | "suspended" | "closed";

export interface StoreCreatedPayload {
  storeId: string;
  ownerUserId: string;
  name: string;
  slug: string;
  status: StoreStatus;
}
export type StoreCreatedEvent = EventEnvelope<StoreCreatedPayload> & {
  eventType: "store.created";
  version: 1;
};

export interface NotificationRequestedPayload {
  userId: string;
  email?: string;
  channel: "email" | "in_app" | "push";
  /** "critical" = verification/password reset/OTP (instant queue). */
  priority: "critical" | "normal";
  templateKey: string;
  data?: Record<string, string>;
  idempotencyKey: string;
}
export type NotificationRequestedEvent =
  EventEnvelope<NotificationRequestedPayload> & {
    eventType: "notification.requested";
    version: 1;
  };

export type PlatformEvent =
  | UserRegisteredEvent
  | ProductCreatedEvent
  | ProductUpdatedEvent
  | StoreCreatedEvent
  | NotificationRequestedEvent;

export const EVENT_TYPES = {
  USER_REGISTERED: "user.registered",
  PRODUCT_CREATED: "product.created",
  PRODUCT_UPDATED: "product.updated",
  STORE_CREATED: "store.created",
  NOTIFICATION_REQUESTED: "notification.requested",
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];
