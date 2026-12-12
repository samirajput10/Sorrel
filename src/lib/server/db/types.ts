import type { Category, Product } from "@/lib/catalog/types";
import type { ShippingMethod } from "@/lib/pricing";

export { DuplicateError } from "./collection";

export type Role = "customer" | "staff" | "admin";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
  /** Missing on accounts created before roles existed: treated as "customer". */
  role?: Role;
  /** Bumped to sign the user out everywhere (role change, password reset). */
  sessionVersion?: number;
  lastLoginAt?: string;
}

export interface OrderAddress {
  firstName: string;
  lastName: string;
  address1: string;
  address2?: string;
  city: string;
  region?: string;
  postalCode: string;
  country: string;
  phone?: string;
}

export interface OrderItem {
  productId: string;
  slug: string;
  name: string;
  sku?: string;
  category?: string;
  colorId: string;
  colorName: string;
  sizeId?: string;
  sizeName?: string;
  image: string;
  unitPrice: number;
  quantity: number;
  /** Units put back into stock after a cancellation or return. */
  restocked?: number;
}

export type OrderStatus = "pending" | "processing" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "paid" | "unpaid" | "partially_refunded" | "refunded" | "voided";
export type PaymentMethod = "card" | "cod";

export interface OrderPayment {
  method: PaymentMethod;
  brand?: string;
  last4?: string;
  status: PaymentStatus;
  /** When the money was received: placement for cards, delivery for pay-on-delivery. */
  paidAt?: string;
}

export interface OrderRefund {
  id: string;
  amount: number;
  reason: string;
  at: string;
  by: string;
  restocked: boolean;
}

export interface OrderEvent {
  at: string;
  type: "created" | "status" | "payment" | "refund" | "note" | "tracking";
  from?: string;
  to?: string;
  note?: string;
  /** Display name of the admin, or "Customer" / "System". */
  by: string;
}

export interface OrderRecord {
  id: string;
  number: string;
  createdAt: string;
  updatedAt?: string;
  userId?: string;
  email: string;
  customerName?: string;
  status: OrderStatus;
  items: OrderItem[];
  shippingAddress: OrderAddress;
  shippingMethod: ShippingMethod;
  promoCode?: string;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  payment: OrderPayment;
  refunds?: OrderRefund[];
  refundedTotal?: number;
  /** True once cancelled/refunded stock has been put back, so it is never restored twice. */
  stockRestored?: boolean;
  tracking?: { carrier: string; number: string };
  history?: OrderEvent[];
  /** Lower-cased number, email and name for search. */
  search?: string;
  /** Incremented on every admin change; used as an optimistic-concurrency guard. */
  rev?: number;
}

export interface SubscriberRecord {
  email: string;
  createdAt: string;
}

export interface MessageRecord {
  id: string;
  name: string;
  email: string;
  topic: string;
  message: string;
  createdAt: string;
}

export type ProductRecord = Product;

export interface CategoryRecord extends Category {
  id: string;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string;
}

export type StockReason = "order" | "cancellation" | "refund" | "restock" | "adjustment" | "correction" | "damaged" | "initial";

export interface StockMovement {
  id: string;
  at: string;
  productId: string;
  productName: string;
  sku: string;
  variantKey: string;
  variantLabel: string;
  delta: number;
  /** Stock level after the change. */
  after: number;
  reason: StockReason;
  note?: string;
  orderId?: string;
  orderNumber?: string;
  by: string;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}
