import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BarChart3,
  Download,
  FileText,
  Lock,
  Package,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useStore } from "../context/StoreContext";
import {
  adminDownloadCsv,
  adminFetch,
  formatINR,
  formatIST,
  type AdminCoupon,
  type AdminCustomer,
  type AdminOverview,
  type AuditLogRecord,
  type OrderRecord,
  type Product,
  type StoreSettings,
} from "../lib/api";

type AdminTab = "analytics" | "catalog" | "orders" | "customers" | "audit";

export default function AdminPage() {
  const { authToken, setAuthToken } = useStore();
  const queryClient = useQueryClient();

  const [adminTokenInput, setAdminTokenInput] = useState("");
  const [activeTab, setActiveTab] = useState<AdminTab>("analytics");
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly">("daily");
  const [customerSearch, setCustomerSearch] = useState("");
  const [buyerType, setBuyerType] = useState<"all" | "first_time" | "returning">(
    "all"
  );
  const [drawerCustomer, setDrawerCustomer] = useState<AdminCustomer | null>(
    null
  );
  const [giftFeeInput, setGiftFeeInput] = useState("");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ["admin-analytics", period, authToken],
    queryFn: () =>
      adminFetch<AdminOverview>(
        `/api/admin/analytics?period=${period}`,
        authToken ?? ""
      ),
    enabled: Boolean(authToken),
    retry: false,
  });

  const productsQuery = useQuery({
    queryKey: ["admin-products", authToken],
    queryFn: () => adminFetch<Product[]>("/api/admin/products", authToken ?? ""),
    enabled: Boolean(authToken) && activeTab === "catalog",
  });

  const settingsQuery = useQuery({
    queryKey: ["admin-settings", authToken],
    queryFn: () =>
      adminFetch<StoreSettings>("/api/admin/settings", authToken ?? ""),
    enabled: Boolean(authToken) && activeTab === "catalog",
  });

  const couponsQuery = useQuery({
    queryKey: ["admin-coupons", authToken],
    queryFn: () =>
      adminFetch<AdminCoupon[]>("/api/admin/coupons", authToken ?? ""),
    enabled: Boolean(authToken) && activeTab === "catalog",
  });

  const ordersQuery = useQuery({
    queryKey: ["admin-orders", authToken],
    queryFn: () =>
      adminFetch<OrderRecord[]>("/api/admin/orders", authToken ?? ""),
    enabled: Boolean(authToken) && activeTab === "orders",
  });

  const customersQuery = useQuery({
    queryKey: ["admin-customers", customerSearch, buyerType, authToken],
    queryFn: () =>
      adminFetch<AdminCustomer[]>(
        `/api/admin/customers?buyer_type=${buyerType}${
          customerSearch
            ? `&search=${encodeURIComponent(customerSearch)}`
            : ""
        }`,
        authToken ?? ""
      ),
    enabled: Boolean(authToken) && activeTab === "customers",
  });

  const customerOrdersQuery = useQuery({
    queryKey: ["admin-customer-orders", drawerCustomer?.id, authToken],
    queryFn: () =>
      adminFetch<OrderRecord[]>(
        `/api/admin/customers/${drawerCustomer?.id}/orders`,
        authToken ?? ""
      ),
    enabled: Boolean(authToken && drawerCustomer),
  });

  const auditQuery = useQuery({
    queryKey: ["admin-audit-logs", authToken],
    queryFn: () =>
      adminFetch<AuditLogRecord[]>("/api/admin/audit-logs", authToken ?? ""),
    enabled: Boolean(authToken) && activeTab === "audit",
  });

  const updateProductMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Record<string, unknown> }) =>
      adminFetch(`/api/admin/products/${id}`, authToken ?? "", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setStatusBanner("Product updated.");
    },
  });

  const deleteProductMutation = useMutation({
    mutationFn: (id: string) =>
      adminFetch(`/api/admin/products/${id}`, authToken ?? "", {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-products"] });
      setStatusBanner("Product soft-deleted.");
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (gift_wrap_fee: string) =>
      adminFetch("/api/admin/settings", authToken ?? "", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gift_wrap_fee }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      setStatusBanner("Store gift-wrap fee updated & audited.");
    },
  });

  const updateOrderMutation = useMutation({
    mutationFn: ({
      id,
      status,
      tracking_number,
    }: {
      id: string;
      status?: string;
      tracking_number?: string;
    }) =>
      adminFetch(`/api/admin/orders/${id}`, authToken ?? "", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, tracking_number }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      setStatusBanner("Order updated.");
    },
  });

  const refundOrderMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      adminFetch(`/api/admin/orders/${id}/refund`, authToken ?? "", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      setStatusBanner("Razorpay refund processed & audited.");
    },
    onError: (err: Error) => setStatusBanner(err.message),
  });

  // Separate Admin Login Guard (ADM-01)
  if (!authToken || overviewQuery.isError) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border border-blush/20 bg-pure-white p-8 shadow-sm">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender text-blush">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-navy">
            HappiHer Admin Portal
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-ink/70">
            Protected by Supabase JWT + <code>require_admin</code> RBAC. Sign
            in with an administrator JWT to continue.
          </p>
          {overviewQuery.isError && (
            <p className="mt-3 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700">
              Access denied: administrator role required.
            </p>
          )}
          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setAuthToken(adminTokenInput.trim() || null);
            }}
            className="mt-5 space-y-3"
          >
            <input
              required
              type="password"
              value={adminTokenInput}
              onChange={(e) => setAdminTokenInput(e.target.value)}
              placeholder="Paste Admin Bearer JWT..."
              className="w-full rounded-xl border border-blush/25 px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-pure-white hover:bg-blush"
            >
              Sign In as Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  const maxRevenue = Math.max(
    1,
    ...(overviewQuery.data?.buckets.map((b) => Number(b.revenue)) ?? [1])
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-blush/15 pb-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blush">
            <ShieldCheck className="h-4 w-4" />
            Admin Dashboard (IST)
          </span>
          <h1 className="mt-1 text-2xl font-bold text-navy">
            HappiHer Operations
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["analytics", "Analytics", BarChart3],
              ["catalog", "Catalog & Settings", Package],
              ["orders", "Orders & Refunds", ShieldCheck],
              ["customers", "Customers", Users],
              ["audit", "Audit Logs", FileText],
            ] as const
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
                activeTab === key
                  ? "bg-navy text-pure-white"
                  : "bg-lavender text-navy hover:bg-blush/20"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {statusBanner && (
        <div className="mt-4 rounded-2xl bg-lavender px-4 py-3 text-sm font-medium text-navy">
          {statusBanner}
        </div>
      )}

      {/* 1. Overview & Sales Analytics */}
      {activeTab === "analytics" && overviewQuery.data && (
        <section className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-blush/15 bg-pure-white p-5">
              <span className="text-xs text-ink/65">Total Revenue (INR)</span>
              <p className="mt-1 text-2xl font-bold text-navy">
                {formatINR(overviewQuery.data.total_revenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-blush/15 bg-pure-white p-5">
              <span className="text-xs text-ink/65">Active Orders</span>
              <p className="mt-1 text-2xl font-bold text-navy">
                {overviewQuery.data.total_orders}
              </p>
            </div>
            <div className="rounded-2xl border border-blush/15 bg-pure-white p-5">
              <span className="text-xs text-ink/65">Low Stock Alerts (&le;10)</span>
              <p className="mt-1 text-2xl font-bold text-blush">
                {overviewQuery.data.low_stock_count}
              </p>
            </div>
            <div className="rounded-2xl border border-blush/15 bg-pure-white p-5">
              <span className="text-xs text-ink/65">
                Partial COD (50/50) Balance Due
              </span>
              <p className="mt-1 text-2xl font-bold text-navy">
                {formatINR(overviewQuery.data.pending_partial_cod_balance)}
              </p>
            </div>
          </div>

          <div className="rounded-3xl border border-blush/15 bg-pure-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex gap-2">
                {(["daily", "weekly", "monthly"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`rounded-full px-3.5 py-1 text-xs font-semibold capitalize ${
                      period === p
                        ? "bg-blush text-pure-white"
                        : "bg-lavender text-navy"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  adminDownloadCsv(
                    `/api/admin/analytics/export?period=${period}`,
                    `happiher-sales-${period}.csv`,
                    authToken
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-xs font-semibold text-pure-white hover:bg-blush"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>

            <div className="mt-6 space-y-3">
              {overviewQuery.data.buckets.length === 0 ? (
                <p className="text-sm text-ink/65">No sales data yet.</p>
              ) : (
                overviewQuery.data.buckets.map((b) => {
                  const pct = Math.max(
                    4,
                    Math.round((Number(b.revenue) / maxRevenue) * 100)
                  );
                  return (
                    <div key={b.label} className="space-y-1 text-xs">
                      <div className="flex justify-between font-medium text-navy">
                        <span>
                          {b.label} ({b.orders_count} orders)
                        </span>
                        <span>{formatINR(b.revenue)}</span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-lavender">
                        <div
                          className="h-full rounded-full bg-blush"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </section>
      )}

      {/* 2. Catalog, Settings & Coupons */}
      {activeTab === "catalog" && (
        <section className="mt-6 space-y-6">
          {/* Gift Wrap Fee Setting */}
          {settingsQuery.data && (
            <div className="rounded-2xl border border-blush/15 bg-lavender/50 p-5">
              <h2 className="text-sm font-bold text-navy">
                Gift-Wrap Flat Fee (INR)
              </h2>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  if (giftFeeInput) updateSettingsMutation.mutate(giftFeeInput);
                }}
                className="mt-3 flex flex-wrap items-center gap-3"
              >
                <span className="text-xs text-ink/75">
                  Current: <strong>{formatINR(settingsQuery.data.gift_wrap_fee)}</strong>
                </span>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={giftFeeInput}
                  onChange={(e) => setGiftFeeInput(e.target.value)}
                  placeholder="New fee ₹"
                  className="w-32 rounded-xl border border-blush/25 bg-pure-white px-3 py-1.5 text-sm"
                />
                <button
                  type="submit"
                  className="rounded-full bg-navy px-4 py-1.5 text-xs font-semibold text-pure-white hover:bg-blush"
                >
                  Update Fee
                </button>
              </form>
            </div>
          )}

          {/* Products Table */}
          <div className="overflow-x-auto rounded-2xl border border-blush/15 bg-pure-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-lavender text-navy">
                <tr>
                  <th className="p-3">Product</th>
                  <th className="p-3">Price (INR)</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Customizable</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/10">
                {(productsQuery.data ?? []).map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-semibold text-navy">{p.name}</td>
                    <td className="p-3">{formatINR(p.price)}</td>
                    <td className="p-3">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          p.stock_count <= 10 ? "text-rose-600" : "text-navy"
                        }`}
                      >
                        {p.stock_count <= 10 && (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        )}
                        {p.stock_count}
                      </span>
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateProductMutation.mutate({
                            id: p.id,
                            patch: { is_customizable: !p.is_customizable },
                          })
                        }
                        className={`rounded-full px-2.5 py-0.5 font-semibold ${
                          p.is_customizable
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {p.is_customizable ? "Yes" : "No"}
                      </button>
                    </td>
                    <td className="p-3">
                      <button
                        type="button"
                        onClick={() => deleteProductMutation.mutate(p.id)}
                        aria-label={`Soft delete ${p.name}`}
                        className="rounded-full p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Coupons */}
          {couponsQuery.data && (
            <div className="rounded-2xl border border-blush/15 bg-pure-white p-5">
              <h2 className="text-sm font-bold text-navy">Active Coupons</h2>
              <div className="mt-3 flex flex-wrap gap-3">
                {couponsQuery.data.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl bg-lavender/60 px-4 py-2 text-xs text-navy"
                  >
                    <strong>{c.code}</strong> ({c.discount_type}: {c.value})
                    &bull; Used {c.used_count}/{c.usage_limit ?? "∞"}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 3. Orders & Refunds */}
      {activeTab === "orders" && (
        <section className="mt-6 space-y-4">
          {(ordersQuery.data ?? []).map((o) => {
            const pay = o.payments[0];
            return (
              <div
                key={o.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blush/15 bg-pure-white p-5 text-xs"
              >
                <div>
                  <div className="font-bold text-navy text-sm">
                    {o.order_number} &bull; {formatINR(o.total)}
                  </div>
                  <p className="mt-1 text-ink/70">
                    {formatIST(o.created_at)} &bull;{" "}
                    {pay?.is_partial_cod
                      ? `Partial COD (50/50) • Paid ${formatINR(
                          pay.advance_paid
                        )} • Due ${formatINR(pay.balance_due)}`
                      : `Online (${pay?.status ?? "pending"})`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={o.status}
                    onChange={(e) =>
                      updateOrderMutation.mutate({
                        id: o.id,
                        status: e.target.value,
                      })
                    }
                    className="rounded-xl border border-blush/25 px-3 py-1.5 font-semibold text-navy"
                  >
                    {[
                      "Placed",
                      "Confirmed",
                      "Packed",
                      "Shipped",
                      "Out for Delivery",
                      "Delivered",
                      "Cancelled",
                      "Refunded",
                    ].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      refundOrderMutation.mutate({
                        id: o.id,
                        reason: "Admin-initiated refund",
                      })
                    }
                    className="rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    Issue Refund
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 4. Customers */}
      {activeTab === "customers" && (
        <section className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search name or email..."
                className="rounded-xl border border-blush/25 px-3.5 py-2 text-xs"
              />
              <select
                value={buyerType}
                onChange={(e) =>
                  setBuyerType(
                    e.target.value as "all" | "first_time" | "returning"
                  )
                }
                className="rounded-xl border border-blush/25 px-3 py-2 text-xs text-navy"
              >
                <option value="all">All Buyers</option>
                <option value="first_time">First-Time</option>
                <option value="returning">Returning</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() =>
                adminDownloadCsv(
                  "/api/admin/customers/export",
                  "happiher-customers.csv",
                  authToken
                )
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-xs font-semibold text-pure-white hover:bg-blush"
            >
              <Download className="h-3.5 w-3.5" />
              Export Customers CSV
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-blush/15 bg-pure-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-lavender text-navy">
                <tr>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Buyer Type</th>
                  <th className="p-3">Orders</th>
                  <th className="p-3">Spend (INR)</th>
                  <th className="p-3">Latest Purchase (IST)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blush/10">
                {(customersQuery.data ?? []).map((c) => (
                  <tr
                    key={c.id}
                    onClick={() => setDrawerCustomer(c)}
                    className="cursor-pointer hover:bg-lavender/40"
                  >
                    <td className="p-3">
                      <div className="font-semibold text-navy">
                        {c.full_name}
                      </div>
                      <div className="text-ink/60">{c.email}</div>
                    </td>
                    <td className="p-3">
                      <span className="rounded-full bg-lavender px-2.5 py-0.5 font-semibold text-blush">
                        {c.buyer_type}
                      </span>
                    </td>
                    <td className="p-3">{c.total_orders}</td>
                    <td className="p-3 font-semibold">
                      {formatINR(c.total_spend)}
                    </td>
                    <td className="p-3">
                      {c.latest_purchase_date
                        ? formatIST(c.latest_purchase_date)
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {drawerCustomer && (
            <div className="rounded-2xl border border-blush/20 bg-lavender/60 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-navy">
                  Purchase History: {drawerCustomer.full_name}
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawerCustomer(null)}
                  className="text-xs font-semibold text-blush hover:underline"
                >
                  Close
                </button>
              </div>
              <ul className="mt-3 space-y-2 text-xs">
                {(customerOrdersQuery.data ?? []).map((o) => (
                  <li key={o.id} className="flex justify-between">
                    <span>
                      {o.order_number} ({o.status}) &bull;{" "}
                      {formatIST(o.created_at)}
                    </span>
                    <strong>{formatINR(o.total)}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* 5. Audit Logs */}
      {activeTab === "audit" && (
        <section className="mt-6 overflow-x-auto rounded-2xl border border-blush/15 bg-pure-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-lavender text-navy">
              <tr>
                <th className="p-3">Timestamp (IST)</th>
                <th className="p-3">Action</th>
                <th className="p-3">Target</th>
                <th className="p-3">Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-blush/10">
              {(auditQuery.data ?? []).map((log) => (
                <tr key={log.id}>
                  <td className="p-3 whitespace-nowrap">
                    {formatIST(log.created_at)}
                  </td>
                  <td className="p-3 font-semibold text-blush">{log.action}</td>
                  <td className="p-3">
                    {log.target_entity} ({log.target_id.slice(0, 8)})
                  </td>
                  <td className="p-3 text-ink/80">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
