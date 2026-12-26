import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CreditCard,
  Lock,
  Package,
  ShieldCheck,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import {
  checkoutOrder,
  fetchCartSummary,
  fetchOrders,
  formatINR,
  formatIST,
  verifyRazorpayPayment,
  type ShippingAddressInput,
} from "../lib/api";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export default function OrdersPage() {
  const { authToken, cartItems, appliedCoupon } = useStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [paymentMode, setPaymentMode] = useState<"full_online" | "partial_cod">(
    "full_online"
  );
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [address, setAddress] = useState<ShippingAddressInput>({
    full_name: "",
    phone: "",
    line1: "",
    line2: "",
    city: "",
    state: "",
    pincode: "",
  });

  const { data: cartSummary } = useQuery({
    queryKey: ["cart-summary", cartItems, appliedCoupon],
    queryFn: () =>
      fetchCartSummary(
        cartItems.map((item) => ({
          product_id: item.productId,
          is_custom_box: item.isCustomBox,
          custom_box_components: item.customBoxComponents ?? null,
          quantity: item.quantity,
          gift_wrap: item.giftWrap,
          gift_message: item.giftMessage || null,
        })),
        appliedCoupon
      ),
    enabled: cartItems.length > 0,
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["orders", authToken],
    queryFn: () => fetchOrders(authToken ?? ""),
    enabled: Boolean(authToken),
  });

  const checkoutMutation = useMutation({
    mutationFn: () => {
      if (!authToken) throw new Error("Please sign in to place an order");
      return checkoutOrder(
        {
          shipping_address: address,
          items: cartItems.map((item) => ({
            product_id: item.productId,
            is_custom_box: item.isCustomBox,
            custom_box_components: item.customBoxComponents ?? null,
            quantity: item.quantity,
            gift_wrap: item.giftWrap,
            gift_message: item.giftMessage || null,
          })),
          coupon_code: appliedCoupon,
          payment_mode: paymentMode,
        },
        authToken
      );
    },
    onSuccess: (data) => {
      setCheckoutError(null);
      queryClient.invalidateQueries({ queryKey: ["orders"] });

      if (window.Razorpay) {
        const rzp = new window.Razorpay({
          key: data.razorpay_key_id,
          amount: data.amount_paise,
          currency: data.currency,
          name: "HappiHer",
          description: data.is_partial_cod
            ? `Partial COD (50/50) Advance for ${data.order.order_number}`
            : `Order ${data.order.order_number}`,
          order_id: data.razorpay_order_id,
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            if (!authToken) return;
            await verifyRazorpayPayment(
              {
                order_id: data.order.id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              },
              authToken
            );
            navigate(`/orders/${data.order.id}`);
          },
          theme: { color: "#C86B85" },
        });
        rzp.open();
      } else {
        navigate(`/orders/${data.order.id}`);
      }
    },
    onError: (err: Error) => {
      setCheckoutError(err.message);
    },
  });

  const handleCheckout = (e: FormEvent) => {
    e.preventDefault();
    checkoutMutation.mutate();
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">
        Checkout &amp; My Orders
      </h1>
      <p className="mt-1 text-sm text-ink/70">
        All payments are processed securely in INR (&#8377;) via Razorpay. Dates
        shown in IST (Asia/Kolkata).
      </p>

      {/* Checkout Section when cart has items */}
      {cartItems.length > 0 && (
        <section className="mt-8 rounded-3xl border border-blush/20 bg-lavender/50 p-6 sm:p-8">
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
            <CreditCard className="h-5 w-5 text-blush" />
            Complete Your Order
          </h2>

          {!authToken ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-blush/25 bg-pure-white p-4 text-sm text-navy">
              <Lock className="h-5 w-5 shrink-0 text-blush" />
              <span>
                <strong>Guest Guard:</strong> Please sign in with an
                email-verified HappiHer account before proceeding to checkout and
                Razorpay payment.
              </span>
            </div>
          ) : (
            <form
              onSubmit={handleCheckout}
              className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Full Name"
                  value={address.full_name}
                  onChange={(e) =>
                    setAddress({ ...address, full_name: e.target.value })
                  }
                  className="rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  placeholder="Phone (+91...)"
                  value={address.phone}
                  onChange={(e) =>
                    setAddress({ ...address, phone: e.target.value })
                  }
                  className="rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  placeholder="Address Line 1"
                  value={address.line1}
                  onChange={(e) =>
                    setAddress({ ...address, line1: e.target.value })
                  }
                  className="sm:col-span-2 rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2.5 text-sm"
                />
                <input
                  placeholder="Address Line 2 (Optional)"
                  value={address.line2 ?? ""}
                  onChange={(e) =>
                    setAddress({ ...address, line2: e.target.value })
                  }
                  className="sm:col-span-2 rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  placeholder="City"
                  value={address.city}
                  onChange={(e) =>
                    setAddress({ ...address, city: e.target.value })
                  }
                  className="rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  placeholder="State"
                  value={address.state}
                  onChange={(e) =>
                    setAddress({ ...address, state: e.target.value })
                  }
                  className="rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2.5 text-sm"
                />
                <input
                  required
                  pattern="^[1-9][0-9]{5}$"
                  placeholder="6-digit Pincode"
                  value={address.pincode}
                  onChange={(e) =>
                    setAddress({ ...address, pincode: e.target.value })
                  }
                  className="rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-4 rounded-2xl bg-pure-white p-5 shadow-sm">
                <h3 className="text-sm font-bold text-navy">Payment Method</h3>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-blush/20 p-3 text-xs">
                  <input
                    type="radio"
                    name="payment_mode"
                    checked={paymentMode === "full_online"}
                    onChange={() => setPaymentMode("full_online")}
                    className="mt-0.5 text-blush"
                  />
                  <div>
                    <span className="font-bold text-navy">
                      Full Online Payment
                    </span>
                    <p className="mt-0.5 text-ink/70">
                      UPI, Cards, Net Banking, Wallets (
                      {formatINR(cartSummary?.total ?? 0)})
                    </p>
                  </div>
                </label>

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-blush/20 p-3 text-xs">
                  <input
                    type="radio"
                    name="payment_mode"
                    checked={paymentMode === "partial_cod"}
                    onChange={() => setPaymentMode("partial_cod")}
                    className="mt-0.5 text-blush"
                  />
                  <div>
                    <span className="font-bold text-navy">
                      Partial COD (50/50)
                    </span>
                    <p className="mt-0.5 text-ink/70">
                      Pay{" "}
                      <strong>
                        {formatINR(cartSummary?.partial_cod_advance ?? 0)}
                      </strong>{" "}
                      now +{" "}
                      <strong>
                        {formatINR(cartSummary?.partial_cod_balance ?? 0)}
                      </strong>{" "}
                      on delivery
                    </p>
                  </div>
                </label>

                {checkoutError && (
                  <p className="text-xs font-medium text-rose-600">
                    {checkoutError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={checkoutMutation.isPending}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-blush px-5 py-3 text-sm font-semibold text-pure-white hover:bg-navy disabled:opacity-50"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {checkoutMutation.isPending
                    ? "Creating Order..."
                    : "Pay & Place Order"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Order History */}
      <section className="mt-10">
        <h2 className="text-xl font-bold text-navy">Order History</h2>

        {!authToken ? (
          <div className="mt-4 rounded-2xl bg-lavender/50 p-6 text-sm text-ink/75">
            Sign in to view your past orders, track shipments, and download
            invoices.
          </div>
        ) : ordersLoading ? (
          <div className="mt-4 rounded-2xl bg-lavender/50 p-6 text-sm text-ink/75">
            Loading orders...
          </div>
        ) : orders.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-lavender/50 p-6 text-sm text-ink/75">
            You haven&apos;t placed any orders yet.
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {orders.map((order) => {
              const partialPayment = order.payments.find(
                (p) => p.is_partial_cod
              );
              return (
                <Link
                  key={order.id}
                  to={`/orders/${order.id}`}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-blush/15 bg-pure-white p-5 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Package className="h-4 w-4 text-blush" />
                      <span className="font-bold text-navy">
                        {order.order_number}
                      </span>
                      <span className="rounded-full bg-lavender px-2.5 py-0.5 text-xs font-semibold text-blush">
                        {order.status}
                      </span>
                      {partialPayment && (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          Partial COD (50/50)
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-ink/65">
                      Placed on {formatIST(order.created_at)} &bull;{" "}
                      {order.items.length} item(s)
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <span className="block text-base font-bold text-navy">
                        {formatINR(order.total)}
                      </span>
                      {partialPayment &&
                        Number(partialPayment.balance_due) > 0 && (
                          <span className="block text-xs font-medium text-amber-700">
                            Balance Due:{" "}
                            {formatINR(partialPayment.balance_due)}
                          </span>
                        )}
                    </div>
                    <ArrowRight className="h-4 w-4 text-blush" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
