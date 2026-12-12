/** Order lifecycle shared by the storefront, the admin and the server. */
import type { OrderStatus, PaymentStatus } from "@/lib/server/db/types";

export type { OrderStatus, PaymentStatus };

export const ORDER_STATUSES: OrderStatus[] = ["pending", "processing", "shipped", "delivered", "cancelled"];
export const PAYMENT_STATUSES: PaymentStatus[] = ["paid", "unpaid", "partially_refunded", "refunded", "voided"];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  paid: "Paid",
  unpaid: "Unpaid",
  partially_refunded: "Partially refunded",
  refunded: "Refunded",
  voided: "Voided",
};

/** Customer-facing wording for the order page. */
export const STATUS_CUSTOMER_COPY: Record<OrderStatus, string> = {
  pending: "We've received your order and will start preparing it shortly.",
  processing: "Your order is being packed at our studio.",
  shipped: "Your order is on its way.",
  delivered: "Your order has been delivered.",
  cancelled: "This order has been cancelled.",
};

/** Forward-only fulfilment transitions. Cancelling is allowed until the order ships. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  pending: ["processing", "shipped", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_STATUSES[from].includes(to);
}

export const FULFILMENT_STEPS: OrderStatus[] = ["pending", "processing", "shipped", "delivered"];
