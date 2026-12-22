import type {
  Address,
  AddressInput,
  ApiClient,
  AssistantRequest,
  AssistantResponse,
  BasketLine,
  Category,
  Customer,
  DashboardSummary,
  FoodieOrder,
  LoginInput,
  Meal,
  MealInput,
  Manager,
  OrderStatus,
  PlaceOrderInput,
  PasswordResetInput,
  RegisterCustomerInput,
  StoreStatus,
  StoreStatusInput,
  WeeklyHours,
} from "./types";

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");
let customerToken: string | null = null;
let managerToken: string | null = null;
let customerProfile: Customer | null = null;
let managerProfile: Manager | null = null;

interface ApiErrorBody {
  message?: string;
  error?: { message?: string };
}

type JsonRecord = Record<string, unknown>;

class ApiRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiRequestError";
  }
}

function record(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null ? value as JsonRecord : {};
}

function stringValue(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function numberValue(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function mealFrom(value: unknown): Meal {
  const item = record(value);
  const categoryValue = record(item.category).name ?? item.category;
  const name = stringValue(item.name, "Menu item");
  return {
    id: stringValue(item.id),
    slug: stringValue(item.slug, name.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
    name,
    category: stringValue(categoryValue, "Mains"),
    description: stringValue(item.description),
    ingredients: Array.isArray(item.ingredients) ? item.ingredients.map((part) => String(part)) : [],
    price: numberValue(item.price),
    stock: numberValue(item.stock ?? item.quantity_available),
    published: Boolean(item.published ?? item.is_published ?? true),
    image: stringValue(item.image ?? item.image_url ?? item.photo_url, "/meals/burger.jpg"),
    label: stringValue(item.label, stringValue(categoryValue, "Fresh today")),
    prepMinutes: numberValue(item.prepMinutes ?? item.prep_minutes, 20),
  };
}

function storeStatusFrom(value: unknown): StoreStatus {
  const status = record(value);
  return {
    isOpen: Boolean(status.isOpen ?? status.is_open),
    acceptsOrders: Boolean(status.acceptsOrders ?? status.accepts_orders),
    nextOpenAt: typeof (status.nextOpenAt ?? status.next_open_at) === "string"
      ? stringValue(status.nextOpenAt ?? status.next_open_at)
      : null,
    estimatedDeliveryMinutes: numberValue(
      status.estimatedDeliveryMinutes ?? status.estimated_delivery_minutes,
      32,
    ),
    pauseReason: stringValue(status.pauseReason ?? status.pause_reason ?? status.reason),
  };
}

function categoryFrom(value: unknown): Category {
  const item = record(value);
  const name = stringValue(item.name, "Menu");
  return {
    id: stringValue(item.id),
    name,
    slug: stringValue(item.slug, name.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
  };
}

function addressFrom(value: unknown): Address {
  const item = record(value);
  return {
    id: stringValue(item.id),
    label: stringValue(item.label, "Delivery"),
    address: stringValue(item.address ?? item.street_address),
    city: stringValue(item.city),
    phone: stringValue(item.phone),
    deliveryNotes: stringValue(item.deliveryNotes ?? item.delivery_notes),
  };
}

function customerFrom(value: unknown): Customer {
  const item = record(value);
  return {
    id: stringValue(item.id),
    name: stringValue(item.name),
    email: stringValue(item.email),
    phone: stringValue(item.phone),
  };
}

function orderFrom(value: unknown): FoodieOrder {
  const order = record(value);
  const items = Array.isArray(order.items) ? order.items : [];
  const orderItems = items.map((value) => {
    const item = record(value);
    const meal = record(item.meal);
    return {
      mealId: stringValue(item.mealId ?? item.meal_id ?? meal.id),
      mealName: stringValue(item.mealName ?? item.meal_name ?? meal.name, "Meal"),
      image: stringValue(item.image ?? item.image_url ?? meal.image_url, "/meals/burger.jpg"),
      quantity: numberValue(item.quantity, 1),
      unitPrice: numberValue(item.unitPrice ?? item.unit_price ?? item.price),
    };
  });
  const rawStatus = stringValue(order.status, "confirmed");
  const validStatuses = ["confirmed", "preparing", "ready", "dispatched", "delivered", "cancelled"] as const;
  const status = validStatuses.find((candidate) => candidate === rawStatus) ?? "confirmed";
  const subtotal = numberValue(order.subtotal ?? order.sub_total);
  const deliveryFee = numberValue(order.deliveryFee ?? order.delivery_fee, 4);
  return {
    id: stringValue(order.id ?? order.order_number),
    customer: customerFrom(order.customer),
    items: orderItems,
    address: addressFrom(order.address ?? order.delivery_address),
    status,
    paymentMethod: "cash_on_delivery",
    subtotal,
    deliveryFee,
    total: numberValue(order.total, subtotal + deliveryFee),
    createdAt: stringValue(order.createdAt ?? order.created_at, new Date().toISOString()),
    estimatedDeliveryMinutes: numberValue(
      order.estimatedDeliveryMinutes ?? order.estimated_delivery_minutes,
      32,
    ),
    notes: stringValue(order.notes),
  };
}

function saveCustomerSession(profile: Customer, token?: string): void {
  if (typeof window === "undefined") return;
  customerProfile = profile;
  customerToken = token ?? null;
}

function saveManagerSession(profile: Manager, token?: string): void {
  if (typeof window === "undefined") return;
  managerProfile = profile;
  managerToken = token ?? null;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  role: "customer" | "manager" | "public" = "public",
): Promise<T> {
  const token = role === "public" || typeof window === "undefined"
    ? null
    : role === "manager" ? managerToken : customerToken;
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${API_URL}/api${path}`, { ...options, headers });
  if (!response.ok) {
    let detail = `Request failed (${response.status}).`;
    try {
      const body = (await response.json()) as ApiErrorBody;
      detail = body.message ?? body.error?.message ?? detail;
    } catch {
      detail = `Request failed (${response.status}).`;
    }
    throw new ApiRequestError(detail, response.status);
  }
  if (response.status === 204) return undefined as T;
  const payload: unknown = await response.json();
  if (typeof payload === "object" && payload !== null && "data" in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

async function assistantRequest(
  path: string,
  input: AssistantRequest,
  role: "customer" | "manager",
): Promise<AssistantResponse> {
  try {
    const response = record(await request<unknown>(
      path,
      {
        method: "POST",
        body: jsonBody({
          message: input.message,
          conversation_id: input.conversationId,
        }),
      },
      role,
    ));
    const answer = stringValue(response.answer);
    return {
      enabled: response.enabled !== false && answer.length > 0,
      answer: answer || "The assistant did not return a response.",
      suggestions: Array.isArray(response.suggestions)
        ? response.suggestions.map((suggestion) => String(suggestion))
        : [],
      conversationId: stringValue(response.conversationId ?? response.conversation_id) || null,
      pendingAction: stringValue(response.pendingAction ?? response.pending_action) || null,
    };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "The assistant request failed.";
    if ((error instanceof ApiRequestError && [502, 503].includes(error.status)) ||
      /provider|configured|unavailable/i.test(detail)) {
      return {
        enabled: false,
        answer: `${role === "manager" ? "Manager Copilot" : "FOODIE Concierge"} is unavailable because its AI provider is not configured.`,
        suggestions: [],
        conversationId: null,
      };
    }
    throw error;
  }
}

export const httpClient: ApiClient = {
  getHealth: () => request("/health"),
  getStoreStatus: async () => storeStatusFrom(await request<unknown>("/store/status")),
  getStoreHours: async () => {
    const data = await request<unknown>("/store/hours");
    const rows = Array.isArray(data) ? data : [];
    return rows.map((value) => {
      const row = record(value);
      return {
        day: stringValue(row.day),
        open: stringValue(row.open ?? row.open_time),
        close: stringValue(row.close ?? row.close_time),
        closed: Boolean(row.closed),
      };
    });
  },
  listCategories: async () => {
    const data = await request<unknown>("/menu/categories");
    return Array.isArray(data) ? data.map(categoryFrom) : [];
  },
  listMeals: (filters) => {
    const query = new URLSearchParams();
    if (filters?.category) query.set("category", filters.category);
    if (filters?.search) query.set("search", filters.search);
    const suffix = query.size ? `?${query.toString()}` : "";
    return request<unknown>(`/menu/items${suffix}`).then((data) =>
      Array.isArray(data) ? data.map(mealFrom) : []);
  },
  getMeal: async (slug) => {
    try {
      return mealFrom(await request<unknown>(`/menu/items/${encodeURIComponent(slug)}`));
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) return null;
      throw error;
    }
  },
  registerCustomer: async (input: RegisterCustomerInput) => {
    const response = await request<{ customer: Customer; token?: string }>(
      "/customer/register",
      { method: "POST", body: jsonBody(input) },
    );
    const customer = customerFrom(response.customer);
    saveCustomerSession(customer, response.token);
    return customer;
  },
  loginCustomer: async (input: LoginInput) => {
    const response = await request<{ customer: Customer; token: string }>(
      "/customer/login",
      { method: "POST", body: jsonBody(input) },
    );
    const customer = customerFrom(response.customer);
    saveCustomerSession(customer, response.token);
    return customer;
  },
  requestPasswordReset: async (role, email) => {
    await request(`/${role}/forgot-password`, {
      method: "POST",
      body: jsonBody({ email }),
    });
  },
  resetPassword: async (role, input) => {
    await request(`/${role}/reset-password`, {
      method: "POST",
      body: jsonBody({
        email: input.email,
        token: input.token,
        password: input.password,
        password_confirmation: input.passwordConfirmation,
      }),
    });
  },
  logoutCustomer: async () => {
    try {
      await request("/customer/logout", { method: "POST" }, "customer");
    } catch {
      // Clear the in-memory credential even when the API is unreachable.
    }
    customerToken = null;
    customerProfile = null;
  },
  getCurrentUser: async () => customerProfile,
  getBasket: async () => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(window.localStorage.getItem("foodie-basket") ?? "[]") as BasketLine[];
    } catch {
      return [];
    }
  },
  listAddresses: async () => {
    const data = await request<unknown>("/customer/addresses", {}, "customer");
    return Array.isArray(data) ? data.map(addressFrom) : [];
  },
  saveAddress: async (input: AddressInput) =>
    addressFrom(await request<unknown>("/customer/addresses", {
      method: "POST",
      body: jsonBody({
        label: input.label,
        address: input.address,
        phone: input.phone,
        delivery_notes: input.deliveryNotes,
      }),
    }, "customer")),
  createOrder: async (input: PlaceOrderInput) => {
    const deliveryAddress = await request<unknown>("/customer/addresses", {
      method: "POST",
      body: jsonBody({
        label: input.address.label,
        address: input.address.address,
        phone: input.address.phone,
        delivery_notes: input.address.deliveryNotes,
      }),
    }, "customer");
    const addressId = record(deliveryAddress).id;
    const response = record(await request<unknown>("/orders", {
      method: "POST",
      body: jsonBody({
        items: input.items.map((item) => ({ meal_id: item.mealId, quantity: item.quantity })),
        address_id: addressId,
        payment_method: input.paymentMethod,
        notes: input.notes,
      }),
    }, "customer"));
    return orderFrom(response.order ?? response);
  },
  listCustomerOrders: async () => {
    const data = await request<unknown>("/customer/orders", {}, "customer");
    return Array.isArray(data) ? data.map(orderFrom) : [];
  },
  getCustomerOrder: async (id) => {
    try {
      return orderFrom(await request<unknown>(`/customer/orders/${encodeURIComponent(id)}`, {}, "customer"));
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 404) return null;
      throw error;
    }
  },
  loginManager: async (input: LoginInput) => {
    const response = await request<{ manager: import("./types").Manager; token: string }>(
      "/manager/login",
      { method: "POST", body: jsonBody(input) },
    );
    const manager = response.manager as Manager;
    saveManagerSession(manager, response.token);
    return manager;
  },
  logoutManager: async () => {
    try {
      await request("/manager/logout", { method: "POST" }, "manager");
    } catch {
      // Clear the in-memory credential even when the API is unreachable.
    }
    managerToken = null;
    managerProfile = null;
  },
  getCurrentManager: async () => managerProfile,
  getManagerDashboard: async () => {
    const response = record(await request<unknown>("/manager/dashboard", {}, "manager"));
    const rawOrders = Array.isArray(response.recent_orders)
      ? response.recent_orders
      : Array.isArray(response.orders) ? response.orders : [];
    const orders = rawOrders.map(orderFrom);
    const count = numberValue(response.orders_today ?? response.orders, orders.length);
    const published = numberValue(response.published_meals, 0);
    const total = numberValue(response.total_meals, published);
    return {
      ordersToday: count,
      preparingOrders: numberValue(response.preparing_orders, orders.filter((order) => order.status === "preparing").length),
      salesToday: numberValue(response.sales ?? response.sales_today),
      salesChangePercent: numberValue(response.sales_change_percent),
      averageDeliveryMinutes: numberValue(response.average_delivery ?? response.average_delivery_minutes, 32),
      publishedMeals: published,
      totalMeals: total,
      recentOrders: orders,
    } satisfies DashboardSummary;
  },
  listManagerMeals: async () => {
    const data = await request<unknown>("/manager/menu/items", {}, "manager");
    return Array.isArray(data) ? data.map(mealFrom) : [];
  },
  saveManagerMeal: async (input: MealInput, id) => {
    const form = new FormData();
    form.append("name", input.name);
    form.append("category_id", input.category.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
    form.append("description", input.description);
    form.append("price", String(input.price));
    form.append("stock", String(input.stock));
    form.append("published", String(input.published));
    if (input.image) form.append("image", input.image);
    return request<Meal>(
      id ? `/manager/menu/items/${encodeURIComponent(id)}` : "/manager/menu/items",
      { method: id ? "PATCH" : "POST", body: form },
      "manager",
    ).then(mealFrom);
  },
  updateStoreHours: async (hours) => {
    const data = await request<unknown>("/manager/store/hours", {
      method: "PUT",
      body: jsonBody({
        weekly_hours: hours.map((day) => ({
          day: day.day,
          open: day.open,
          close: day.close,
          closed: day.closed,
        })),
      }),
    }, "manager");
    return Array.isArray(data) ? data.map((value) => {
      const row = record(value);
      return {
        day: stringValue(row.day),
        open: stringValue(row.open ?? row.open_time),
        close: stringValue(row.close ?? row.close_time),
        closed: Boolean(row.closed),
      };
    }) : hours;
  },
  updateStoreStatus: async (input: StoreStatusInput) =>
    storeStatusFrom(await request<unknown>("/manager/store/status", {
      method: "PATCH",
      body: jsonBody({
        is_open: input.isOpen,
        accepts_orders: input.acceptsOrders,
        reason: input.pauseReason,
        estimated_delivery_minutes: input.estimatedDeliveryMinutes,
      }),
    }, "manager")),
  listManagerOrders: async () => {
    const data = await request<unknown>("/manager/orders", {}, "manager");
    return Array.isArray(data) ? data.map(orderFrom) : [];
  },
  updateOrderStatus: async (id: string, status: OrderStatus) =>
    orderFrom(await request<unknown>(`/manager/orders/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: jsonBody({ status }),
    }, "manager")),
  sendCustomerAssistantMessage: (input) =>
    assistantRequest("/customer/assistant/chat", input, "customer"),
  sendManagerAssistantMessage: (input) =>
    assistantRequest("/manager/assistant/chat", input, "manager"),
};
