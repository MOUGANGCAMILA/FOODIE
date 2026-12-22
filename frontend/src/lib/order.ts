import type { BasketLine, FoodieOrder, OrderStatus } from "@/api/types";

export interface OrderTotals {
  subtotal: number;
  deliveryFee: number;
  total: number;
}

export function updateBasketLine(
  lines: BasketLine[],
  mealId: string,
  quantity: number,
  mode: "add" | "set",
): BasketLine[] {
  if (quantity <= 0) return lines.filter((line) => line.mealId !== mealId);
  const found = lines.some((line) => line.mealId === mealId);
  if (!found) return [...lines, { mealId, quantity }];
  return lines.map((line) => line.mealId === mealId
    ? { ...line, quantity: mode === "add" ? line.quantity + quantity : quantity }
    : line);
}

export function calculateOrderTotals(
  lines: Array<{ quantity: number; unitPrice: number }>,
  deliveryFee = 4,
): OrderTotals {
  const subtotal = lines.reduce((total, line) => total + line.quantity * line.unitPrice, 0);
  return { subtotal, deliveryFee: lines.length > 0 ? deliveryFee : 0, total: subtotal + (lines.length > 0 ? deliveryFee : 0) };
}

const nextStatus: Partial<Record<OrderStatus, OrderStatus>> = {
  confirmed: "preparing",
  preparing: "ready",
  ready: "dispatched",
  dispatched: "delivered",
};

export function nextOrderStatus(status: OrderStatus): OrderStatus | null {
  return nextStatus[status] ?? null;
}

export function orderProgressIndex(status: OrderStatus): number {
  const statuses: OrderStatus[] = ["confirmed", "preparing", "ready", "dispatched", "delivered"];
  return statuses.indexOf(status);
}

export function canAdvanceOrder(order: FoodieOrder): boolean {
  return nextOrderStatus(order.status) !== null;
}

export function validateMealPhoto(file: File): string | null {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
  if (!allowedTypes.includes(file.type)) return "Choose a JPG, PNG, or WebP image.";
  if (file.size > 10 * 1024 * 1024) return "The meal photo must be smaller than 10 MB.";
  return null;
}
