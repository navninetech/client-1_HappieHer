const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000";

export interface Category {
  id: string;
  name: string;
  slug: string;
  image_url: string | null;
  is_active: boolean;
}

export interface Product {
  id: string;
  category_id: string;
  category_name: string;
  category_slug: string;
  name: string;
  slug: string;
  description: string | null;
  image_urls: string[];
  mrp: string;
  price: string;
  gst_rate: string;
  stock_count: number;
  is_customizable: boolean;
  is_active: boolean;
  average_rating: number;
  review_count: number;
}

export interface Review {
  id: string;
  user_id: string;
  reviewer_name: string;
  product_id: string;
  rating: number;
  comment: string | null;
  verified_buyer: boolean;
  created_at: string;
}

export interface ProductDetail extends Product {
  reviews: Review[];
  can_review: boolean;
}

export interface ProductQueryParams {
  search?: string;
  category?: string;
  min_price?: string;
  max_price?: string;
  in_stock?: boolean;
  customizable?: boolean;
  sort?: string;
}

export function formatINR(value: string | number): string {
  const num = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(num)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export function discountPercent(mrp: string | number, price: string | number): number {
  const m = Number(mrp);
  const p = Number(price);
  if (!m || m <= p) return 0;
  return Math.round(((m - p) / m) * 100);
}

export async function fetchCategories(): Promise<Category[]> {
  const res = await fetch(`${API_BASE_URL}/api/categories`);
  if (!res.ok) throw new Error("Failed to load categories");
  return res.json() as Promise<Category[]>;
}

export async function fetchProducts(
  params: ProductQueryParams = {}
): Promise<Product[]> {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set("search", params.search.trim());
  if (params.category) query.set("category", params.category);
  if (params.min_price) query.set("min_price", params.min_price);
  if (params.max_price) query.set("max_price", params.max_price);
  if (params.in_stock !== undefined) query.set("in_stock", String(params.in_stock));
  if (params.customizable !== undefined)
    query.set("customizable", String(params.customizable));
  if (params.sort) query.set("sort", params.sort);

  const qs = query.toString();
  const res = await fetch(`${API_BASE_URL}/api/products${qs ? `?${qs}` : ""}`);
  if (!res.ok) throw new Error("Failed to load products");
  return res.json() as Promise<Product[]>;
}

export async function fetchProductDetail(
  slugOrId: string,
  token?: string | null
): Promise<ProductDetail> {
  const headers: HeadersInit = {};
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/api/products/${slugOrId}`, {
    headers,
  });
  if (!res.ok) throw new Error("Product not found");
  return res.json() as Promise<ProductDetail>;
}

export async function submitProductReview(
  productId: string,
  payload: { rating: number; comment?: string },
  token: string
): Promise<Review> {
  const res = await fetch(`${API_BASE_URL}/api/products/${productId}/reviews`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Review failed" }));
    throw new Error(err.detail ?? "Could not submit review");
  }
  return res.json() as Promise<Review>;
}

export interface CustomBoxComponentInput {
  product_id: string;
  quantity: number;
}

export interface CartItemInput {
  product_id?: string | null;
  is_custom_box?: boolean;
  custom_box_components?: CustomBoxComponentInput[] | null;
  quantity: number;
  gift_wrap?: boolean;
  gift_message?: string | null;
}

export interface CustomBoxComponentOut {
  product_id: string;
  name: string;
  slug: string;
  unit_price: string;
  quantity: number;
  stock_count: number;
  line_total: string;
}

export interface CartItemOut {
  id: string | null;
  product_id: string | null;
  name: string;
  slug: string | null;
  image_url: string | null;
  is_custom_box: boolean;
  custom_box_components: CustomBoxComponentOut[];
  unit_price: string;
  quantity: number;
  stock_count: number;
  gift_wrap: boolean;
  gift_message: string | null;
  gift_wrap_charge: string;
  line_subtotal: string;
}

export interface CartSummary {
  items: CartItemOut[];
  subtotal: string;
  discount: string;
  gift_wrap_charge: string;
  delivery_fee: string;
  total: string;
  partial_cod_advance: string;
  partial_cod_balance: string;
  applied_coupon_code: string | null;
  coupon_error: string | null;
  gift_wrap_unit_fee: string;
  free_delivery_threshold: string;
  currency: string;
}

export async function fetchCartSummary(
  items: CartItemInput[],
  couponCode?: string | null
): Promise<CartSummary> {
  const res = await fetch(`${API_BASE_URL}/api/cart/summary`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items,
      coupon_code: couponCode || null,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Summary failed" }));
    throw new Error(err.detail ?? "Could not compute cart summary");
  }
  return res.json() as Promise<CartSummary>;
}

export interface ShippingAddressInput {
  full_name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

export interface OrderItemRecord {
  id: string;
  product_id: string | null;
  product_name_snapshot: string;
  unit_price_snapshot: string;
  gst_rate_snapshot: string;
  quantity: number;
  is_custom_box: boolean;
  custom_box_snapshot: Array<{
    product_id: string;
    name: string;
    unit_price: string;
    quantity: number;
  }> | null;
  gift_wrap: boolean;
  gift_message: string | null;
  gift_wrap_charge_snapshot: string;
  line_total: string;
}

export interface PaymentRecord {
  id: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  method: string | null;
  is_partial_cod: boolean;
  advance_paid: string;
  balance_due: string;
  status: string;
  created_at: string;
}

export interface OrderRecord {
  id: string;
  order_number: string;
  status: string;
  tracking_number: string | null;
  coupon_code: string | null;
  subtotal: string;
  discount: string;
  gift_wrap_charge: string;
  delivery_fee: string;
  total: string;
  shipping_address_snapshot: ShippingAddressInput;
  created_at: string;
  updated_at: string;
  items: OrderItemRecord[];
  payments: PaymentRecord[];
}

export interface CheckoutResponse {
  order: OrderRecord;
  razorpay_key_id: string;
  razorpay_order_id: string;
  amount_paise: number;
  currency: string;
  is_partial_cod: boolean;
  advance_amount: string;
  balance_due: string;
}

export function formatIST(isoDate: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(isoDate));
}

export async function fetchOrders(token: string): Promise<OrderRecord[]> {
  const res = await fetch(`${API_BASE_URL}/api/orders`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to load orders");
  return res.json() as Promise<OrderRecord[]>;
}

export async function fetchOrderDetail(
  orderId: string,
  token: string
): Promise<OrderRecord> {
  const res = await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Order not found");
  return res.json() as Promise<OrderRecord>;
}

export async function checkoutOrder(
  payload: {
    shipping_address: ShippingAddressInput;
    items: CartItemInput[];
    coupon_code?: string | null;
    payment_mode: "full_online" | "partial_cod";
  },
  token: string
): Promise<CheckoutResponse> {
  const res = await fetch(`${API_BASE_URL}/api/orders/checkout`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Checkout failed" }));
    throw new Error(err.detail ?? "Checkout failed");
  }
  return res.json() as Promise<CheckoutResponse>;
}

export async function verifyRazorpayPayment(
  payload: {
    order_id: string;
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  },
  token: string
): Promise<OrderRecord> {
  const res = await fetch(`${API_BASE_URL}/api/payments/verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Verification failed" }));
    throw new Error(err.detail ?? "Payment verification failed");
  }
  return res.json() as Promise<OrderRecord>;
}

export async function cancelOrder(
  orderId: string,
  token: string
): Promise<OrderRecord> {
  const res = await fetch(`${API_BASE_URL}/api/orders/${orderId}/cancel`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Cancel failed" }));
    throw new Error(err.detail ?? "Could not cancel order");
  }
  return res.json() as Promise<OrderRecord>;
}

export async function requestOrderRefund(
  orderId: string,
  reason: string,
  token: string
): Promise<{ id: string; status: string }> {
  const res = await fetch(
    `${API_BASE_URL}/api/orders/${orderId}/refund-request`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason }),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Refund failed" }));
    throw new Error(err.detail ?? "Could not submit refund request");
  }
  return res.json() as Promise<{ id: string; status: string }>;
}

export interface NotificationConsent {
  purchase_reminders_enabled: boolean;
  email_enabled: boolean;
  fcm_push_enabled: boolean;
  google_calendar_enabled: boolean;
  fcm_token: string | null;
  updated_at: string;
}

export interface InAppNotification {
  id: string;
  title: string;
  body: string;
  action_url: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ReminderRecord {
  id: string;
  purchase_order_id: string | null;
  scheduled_date: string;
  channel: string;
  is_enabled: boolean;
  sent_at: string | null;
  google_event_id: string | null;
  created_at: string;
}

export interface PreferencesOverview {
  consent: NotificationConsent;
  google_calendar_connected: boolean;
  in_app_notifications: InAppNotification[];
  reminders: ReminderRecord[];
}

export async function fetchNotificationPreferences(
  token: string
): Promise<PreferencesOverview> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/preferences`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to load notification preferences");
  return res.json() as Promise<PreferencesOverview>;
}

export async function updateNotificationPreferences(
  payload: Partial<Omit<NotificationConsent, "updated_at">>,
  token: string
): Promise<NotificationConsent> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/preferences`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update preferences");
  return res.json() as Promise<NotificationConsent>;
}

export async function createPersonalReminder(
  payload: { title: string; scheduled_date: string; sync_to_google_calendar: boolean },
  token: string
): Promise<ReminderRecord> {
  const res = await fetch(`${API_BASE_URL}/api/notifications/reminders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to create reminder");
  return res.json() as Promise<ReminderRecord>;
}

export async function deletePersonalReminder(
  reminderId: string,
  token: string
): Promise<void> {
  const res = await fetch(
    `${API_BASE_URL}/api/notifications/reminders/${reminderId}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (!res.ok) throw new Error("Failed to delete reminder");
}

export async function getGoogleCalendarAuthUrl(token: string): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/api/calendar/auth-url`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Google Calendar OAuth is not configured");
  const data = (await res.json()) as { auth_url: string };
  return data.auth_url;
}

export async function disconnectGoogleCalendar(token: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/calendar/disconnect`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to disconnect Google Calendar");
}

export async function submitDpdpaDeletionRequest(
  reason: string,
  token: string
): Promise<{ id: string; status: string }> {
  const res = await fetch(
    `${API_BASE_URL}/api/notifications/dpdpa-deletion-request`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason: reason || null }),
    }
  );
  if (!res.ok) throw new Error("Failed to submit deletion request");
  return res.json() as Promise<{ id: string; status: string }>;
}

export interface AdminOverview {
  total_revenue: string;
  total_orders: number;
  low_stock_count: number;
  pending_partial_cod_balance: string;
  buckets: Array<{ label: string; orders_count: number; revenue: string }>;
}

export interface AdminCustomer {
  id: string;
  full_name: string;
  email: string;
  is_verified: boolean;
  buyer_type: "First-Time" | "Returning" | "No Orders";
  total_orders: number;
  total_spend: string;
  latest_purchase_date: string | null;
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor_id: string | null;
  action: string;
  target_entity: string;
  target_id: string;
  summary: string | null;
  created_at: string;
}

export interface StoreSettings {
  gift_wrap_fee: string;
  delivery_fee: string;
  free_delivery_threshold: string;
  updated_at: string;
}

export interface AdminCoupon {
  id: string;
  code: string;
  discount_type: "percentage" | "flat";
  value: string;
  min_cart_value: string;
  used_count: number;
  usage_limit: number | null;
  is_active: boolean;
}

export async function adminFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401 || res.status === 403) {
    throw new Error("Admin authorization required");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Request failed" }));
    throw new Error(err.detail ?? "Admin request failed");
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function adminDownloadCsv(
  path: string,
  filename: string,
  token: string
): Promise<void> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("CSV export failed");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
