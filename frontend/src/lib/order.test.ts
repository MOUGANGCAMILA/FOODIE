import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/api";
import {
  calculateOrderTotals,
  canAdvanceOrder,
  nextOrderStatus,
  orderProgressIndex,
  updateBasketLine,
  validateMealPhoto,
} from "@/lib/order";

describe("customer ordering helpers", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("adds, updates, and removes basket quantities without losing other meals", () => {
    const basket = [{ mealId: "burger", quantity: 1 }];
    const added = updateBasketLine(basket, "burger", 2, "add");
    const withPasta = updateBasketLine(added, "pasta", 1, "set");
    const updated = updateBasketLine(withPasta, "burger", 2, "set");
    expect(updated).toEqual([
      { mealId: "burger", quantity: 2 },
      { mealId: "pasta", quantity: 1 },
    ]);
    expect(updateBasketLine(updated, "burger", 0, "set")).toEqual([
      { mealId: "pasta", quantity: 1 },
    ]);
  });

  it("calculates the preview checkout total and omits delivery for an empty basket", () => {
    expect(calculateOrderTotals([
      { quantity: 2, unitPrice: 18 },
      { quantity: 1, unitPrice: 17 },
    ])).toEqual({ subtotal: 53, deliveryFee: 4, total: 57 });
    expect(calculateOrderTotals([])).toEqual({ subtotal: 0, deliveryFee: 0, total: 0 });
  });

  it("advances order states only through supported fulfillment steps", () => {
    expect(nextOrderStatus("confirmed")).toBe("preparing");
    expect(nextOrderStatus("preparing")).toBe("ready");
    expect(nextOrderStatus("ready")).toBe("dispatched");
    expect(nextOrderStatus("dispatched")).toBe("delivered");
    expect(nextOrderStatus("delivered")).toBeNull();
    expect(orderProgressIndex("preparing")).toBe(1);
  });

  it("only allows orders with a next fulfillment status to advance", () => {
    const order = {
      id: "order-1",
      customer: { id: "customer-1", name: "Guest", email: "guest@example.com", phone: "555-0100" },
      items: [],
      address: { id: "address-1", label: "Home", address: "1 Main St", city: "Town", phone: "555-0100", deliveryNotes: "" },
      status: "preparing" as const,
      paymentMethod: "cash_on_delivery" as const,
      subtotal: 10,
      deliveryFee: 4,
      total: 14,
      createdAt: "2026-12-19T12:00:00Z",
      estimatedDeliveryMinutes: 32,
      notes: "",
    };
    expect(canAdvanceOrder(order)).toBe(true);
    expect(canAdvanceOrder({ ...order, status: "delivered" })).toBe(false);
    expect(canAdvanceOrder({ ...order, status: "cancelled" })).toBe(false);
  });

  it("validates real meal photo uploads by type and size", () => {
    expect(validateMealPhoto(new File(["photo"], "dish.webp", { type: "image/webp" }))).toBeNull();
    expect(validateMealPhoto(new File(["document"], "menu.pdf", { type: "application/pdf" }))).toMatch(/JPG, PNG, or WebP/);
    const oversizedPhoto = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large.png", { type: "image/png" });
    expect(validateMealPhoto(oversizedPhoto)).toMatch(/smaller than 10 MB/);
  });

  it("places and tracks a delivery order through the API seam", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, options?: RequestInit) => {
      const method = options?.method ?? "GET";
      if (method === "POST" && String(_url).endsWith("/customer/addresses")) {
        return new Response(JSON.stringify({ data: { id: 12, label: "Home", address: "24 Garden Lane", city: "Brookside", phone: "+1 (555) 014-2200", delivery_notes: "" } }), { status: 201, headers: { "Content-Type": "application/json" } });
      }
      if (method === "POST" && String(_url).endsWith("/orders")) {
        return new Response(JSON.stringify({ order: { id: "1", order_number: "FO-1", status: "confirmed", items: [], subtotal: 53, delivery_fee: 4, total: 57, payment_method: "cash_on_delivery", estimated_delivery_minutes: 32, created_at: "2026-12-19T12:00:00Z" } }), { status: 201, headers: { "Content-Type": "application/json" } });
      }
      if (String(_url).endsWith("/customer/orders/1")) {
        return new Response(JSON.stringify({ data: { id: "1", order_number: "FO-1", status: "confirmed", items: [], subtotal: 53, delivery_fee: 4, total: 57, payment_method: "cash_on_delivery", estimated_delivery_minutes: 32, created_at: "2026-12-19T12:00:00Z" } }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ message: "Not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    }));
    const order = await api.createOrder({
      items: [{ mealId: "1", quantity: 2 }, { mealId: "2", quantity: 1 }],
      address: { label: "Home", address: "24 Garden Lane", city: "Brookside", phone: "+1 (555) 014-2200", deliveryNotes: "" },
      paymentMethod: "cash_on_delivery", notes: "",
    });
    expect(order.total).toBe(57);
    expect(order.paymentMethod).toBe("cash_on_delivery");
    expect(await api.getCustomerOrder(order.id)).toMatchObject({ id: order.id, status: "confirmed" });
  });

  it("keeps customer signup validation and existing-email feedback in the API layer", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, options?: RequestInit) => {
      const body = JSON.parse(String(options?.body ?? "{}")) as { email?: string };
      if (body.email === "ALEX@example.com") {
        return new Response(JSON.stringify({ message: "Email already exists." }), { status: 422, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ customer: { id: "2", name: "Taylor Guest", email: "taylor@example.com", phone: "555-0111" }, token: "customer-token" }), { status: 201, headers: { "Content-Type": "application/json" } });
    }));
    await expect(api.registerCustomer({ name: "Alex Morgan", email: "ALEX@example.com", phone: "555-0123", password: "example-password" })).rejects.toThrow(/already exists/i);
    const customer = await api.registerCustomer({
      name: "Taylor Guest",
      email: "taylor@example.com",
      phone: "555-0111",
      password: "example-password",
    });
    expect(await api.getCurrentUser()).toEqual(customer);
  });

  it("protects manager data behind a distinct manager session", async () => {
    vi.stubGlobal("fetch", vi.fn(async (_url: string, options?: RequestInit) => {
      const url = String(_url);
      if (url.endsWith("/manager/login")) {
        return new Response(JSON.stringify({ manager: { id: "9", name: "Manager", email: "manager@foodie.local", role: "manager" }, token: "manager-token" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      if (url.endsWith("/manager/menu/items")) {
        const headers = new Headers(options?.headers);
        if (headers.get("Authorization")?.startsWith("Bearer ")) {
          return new Response(JSON.stringify({ data: [{ id: "1" }, { id: "2" }, { id: "3" }, { id: "4" }] }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
      }
      if (url.endsWith("/manager/dashboard")) {
        return new Response(JSON.stringify({ message: "Manager sign in required." }), { status: 401, headers: { "Content-Type": "application/json" } });
      }
      return new Response(JSON.stringify({ message: "Unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
    }));
    await expect(api.getManagerDashboard()).rejects.toThrow(/manager sign in/i);
    await api.loginManager({ email: "manager@foodie.local", password: "private-password" });
    const meals = await api.listManagerMeals();
    expect(meals).toHaveLength(4);
    await api.logoutManager();
    await expect(api.listManagerMeals()).rejects.toThrow(/unauthorized/i);
  });
});
