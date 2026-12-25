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


// --- Phase 2 events (cart/inventory/order/payment/shipping) ---------------

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export interface OrderPlacedItem {
  productId: string;
  variantId?: string;
  quantity: number;
  /** Integer minor units; server-side price at checkout time. */
  unitPriceMinor: number;
}

export interface OrderPlacedPayload {
  orderId: string;
  checkoutId: string;
  customerUserId: string;
  storeId: string;
  status: "pending";
  items: OrderPlacedItem[];
  subtotalMinor: number;
  deliveryChargeMinor: number;
  discountTotalMinor?: number;
  grandTotalMinor: number;
  currency: string;
  paymentMethodCode: string;
}
export type OrderPlacedEvent = EventEnvelope<OrderPlacedPayload> & {
  eventType: "order.placed";
  version: 1;
};

export interface OrderStatusChangedPayload {
  orderId: string;
  storeId: string;
  customerUserId: string;
  previousStatus: OrderStatus;
  newStatus: OrderStatus;
  actorUserId?: string;
  reason?: string;
}
export type OrderStatusChangedEvent =
  EventEnvelope<OrderStatusChangedPayload> & {
    eventType: "order.status_changed";
    version: 1;
  };

export type PaymentStatus =
  | "pending"
  | "awaiting_collection"
  | "paid"
  | "failed"
  | "cancelled"
  | "partially_refunded"
  | "refunded";

export interface PaymentInitiatedPayload {
  paymentId: string;
  orderId: string;
  storeId: string;
  customerUserId: string;
  methodCode: string;
  /** Integer minor units; computed server-side from the order total. */
  amountMinor: number;
  currency: string;
  status: "pending" | "awaiting_collection" | "paid" | "failed" | "cancelled";
}
export type PaymentInitiatedEvent = EventEnvelope<PaymentInitiatedPayload> & {
  eventType: "payment.initiated";
  version: 1;
};

export interface PaymentConfirmedPayload {
  paymentId: string;
  orderId: string;
  storeId: string;
  customerUserId: string;
  methodCode: string;
  amountMinor: number;
  currency: string;
  providerReference?: string;
  /** COD: delivery person/seller who collected the cash. */
  collectedByUserId?: string;
  confirmedAt?: string; // ISO 8601
}
export type PaymentConfirmedEvent = EventEnvelope<PaymentConfirmedPayload> & {
  eventType: "payment.confirmed";
  version: 1;
};

export interface StockReservedPayload {
  reservationId: string;
  orderId: string;
  storeId: string;
  productId: string;
  variantId?: string;
  quantity: number;
  expiresAt: string; // ISO 8601
}
export type StockReservedEvent = EventEnvelope<StockReservedPayload> & {
  eventType: "stock.reserved";
  version: 1;
};

export interface StockReleasedPayload {
  reservationId: string;
  orderId: string;
  storeId: string;
  productId: string;
  variantId?: string;
  quantity: number;
  reason: "expired" | "order_cancelled" | "manual" | "payment_failed";
}
export type StockReleasedEvent = EventEnvelope<StockReleasedPayload> & {
  eventType: "stock.released";
  version: 1;
};

export type ShipmentStatus =
  | "pending"
  | "assigned"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "failed_attempt"
  | "returned"
  | "cancelled";

export interface ShipmentCreatedPayload {
  shipmentId: string;
  orderId: string;
  storeId: string;
  customerUserId: string;
  status: "pending";
  zoneId?: string;
  deliveryChargeMinor: number;
  currency: string;
  trackingCode?: string;
}
export type ShipmentCreatedEvent = EventEnvelope<ShipmentCreatedPayload> & {
  eventType: "shipment.created";
  version: 1;
};

export interface ShipmentStatusChangedPayload {
  shipmentId: string;
  orderId: string;
  storeId: string;
  previousStatus: ShipmentStatus;
  newStatus: ShipmentStatus;
  deliveryPersonUserId?: string;
  actorUserId?: string;
  note?: string;
}
export type ShipmentStatusChangedEvent =
  EventEnvelope<ShipmentStatusChangedPayload> & {
    eventType: "shipment.status_changed";
    version: 1;
  };

export type PlatformEvent =
  | UserRegisteredEvent
  | ProductCreatedEvent
  | ProductUpdatedEvent
  | StoreCreatedEvent
  | NotificationRequestedEvent
  | OrderPlacedEvent
  | OrderStatusChangedEvent
  | PaymentInitiatedEvent
  | PaymentConfirmedEvent
  | StockReservedEvent
  | StockReleasedEvent
  | ShipmentCreatedEvent
  | ShipmentStatusChangedEvent;

export const EVENT_TYPES = {
  USER_REGISTERED: "user.registered",
  PRODUCT_CREATED: "product.created",
  PRODUCT_UPDATED: "product.updated",
  STORE_CREATED: "store.created",
  NOTIFICATION_REQUESTED: "notification.requested",
  ORDER_PLACED: "order.placed",
  ORDER_STATUS_CHANGED: "order.status_changed",
  PAYMENT_INITIATED: "payment.initiated",
  PAYMENT_CONFIRMED: "payment.confirmed",
  STOCK_RESERVED: "stock.reserved",
  STOCK_RELEASED: "stock.released",
  SHIPMENT_CREATED: "shipment.created",
  SHIPMENT_STATUS_CHANGED: "shipment.status_changed",
} as const;

export type EventType = (typeof EVENT_TYPES)[keyof typeof EVENT_TYPES];
