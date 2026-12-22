export type Role = "customer" | "manager";
export type OrderStatus =
  | "confirmed"
  | "preparing"
  | "ready"
  | "dispatched"
  | "delivered"
  | "cancelled";

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Meal {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  ingredients: string[];
  price: number;
  stock: number;
  published: boolean;
  image: string;
  label: string;
  prepMinutes: number;
}

export interface StoreStatus {
  isOpen: boolean;
  acceptsOrders: boolean;
  nextOpenAt: string | null;
  estimatedDeliveryMinutes: number;
  pauseReason: string;
}

export interface WeeklyHours {
  day: string;
  open: string;
  close: string;
  closed: boolean;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface Manager {
  id: string;
  name: string;
  email: string;
  role: "manager";
}

export interface Address {
  id: string;
  label: string;
  address: string;
  city: string;
  phone: string;
  deliveryNotes: string;
}

export interface OrderItem {
  mealId: string;
  mealName: string;
  image: string;
  quantity: number;
  unitPrice: number;
}

export interface BasketLine {
  mealId: string;
  quantity: number;
}

export interface FoodieOrder {
  id: string;
  customer: Customer;
  items: OrderItem[];
  address: Address;
  status: OrderStatus;
  paymentMethod: "cash_on_delivery";
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: string;
  estimatedDeliveryMinutes: number;
  notes: string;
}

export interface DashboardSummary {
  ordersToday: number;
  preparingOrders: number;
  salesToday: number;
  salesChangePercent: number;
  averageDeliveryMinutes: number;
  publishedMeals: number;
  totalMeals: number;
  recentOrders: FoodieOrder[];
}

export interface RegisterCustomerInput {
  name: string;
  email: string;
  password: string;
  phone: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface PasswordResetInput {
  email: string;
  token: string;
  password: string;
  passwordConfirmation: string;
}

export interface AddressInput {
  label: string;
  address: string;
  city: string;
  phone: string;
  deliveryNotes: string;
}

export interface PlaceOrderInput {
  items: Array<{ mealId: string; quantity: number }>;
  address: AddressInput;
  paymentMethod: "cash_on_delivery";
  notes: string;
}

export interface MealInput {
  name: string;
  category: string;
  description: string;
  price: number;
  stock: number;
  published: boolean;
  image?: File;
}

export interface StoreStatusInput {
  isOpen: boolean;
  acceptsOrders: boolean;
  pauseReason: string;
  estimatedDeliveryMinutes: number;
}

export interface AssistantRequest {
  message: string;
  conversationId?: string;
}

export interface AssistantResponse {
  enabled: boolean;
  answer: string;
  suggestions: string[];
  conversationId: string | null;
  pendingAction?: string | null;
}

export interface ApiClient {
  getHealth(): Promise<{ status: string }>;
  getStoreStatus(): Promise<StoreStatus>;
  getStoreHours(): Promise<WeeklyHours[]>;
  listCategories(): Promise<Category[]>;
  listMeals(filters?: { category?: string; search?: string }): Promise<Meal[]>;
  getMeal(slug: string): Promise<Meal | null>;
  registerCustomer(input: RegisterCustomerInput): Promise<Customer>;
  loginCustomer(input: LoginInput): Promise<Customer>;
  requestPasswordReset(role: Role, email: string): Promise<void>;
  resetPassword(role: Role, input: PasswordResetInput): Promise<void>;
  logoutCustomer(): Promise<void>;
  getCurrentUser(): Promise<Customer | null>;
  getBasket(): Promise<BasketLine[]>;
  listAddresses(): Promise<Address[]>;
  saveAddress(input: AddressInput): Promise<Address>;
  createOrder(input: PlaceOrderInput): Promise<FoodieOrder>;
  listCustomerOrders(): Promise<FoodieOrder[]>;
  getCustomerOrder(id: string): Promise<FoodieOrder | null>;
  loginManager(input: LoginInput): Promise<Manager>;
  logoutManager(): Promise<void>;
  getCurrentManager(): Promise<Manager | null>;
  getManagerDashboard(): Promise<DashboardSummary>;
  listManagerMeals(): Promise<Meal[]>;
  saveManagerMeal(input: MealInput, id?: string): Promise<Meal>;
  updateStoreHours(hours: WeeklyHours[]): Promise<WeeklyHours[]>;
  updateStoreStatus(input: StoreStatusInput): Promise<StoreStatus>;
  listManagerOrders(): Promise<FoodieOrder[]>;
  updateOrderStatus(id: string, status: OrderStatus): Promise<FoodieOrder>;
  sendCustomerAssistantMessage(input: AssistantRequest): Promise<AssistantResponse>;
  sendManagerAssistantMessage(input: AssistantRequest): Promise<AssistantResponse>;
}
