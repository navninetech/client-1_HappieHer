import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  FileText,
  Gift,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import {
  cancelOrder,
  fetchOrderDetail,
  formatINR,
  formatIST,
  requestOrderRefund,
} from "../lib/api";

const ORDER_STEPS = [
  "Placed",
  "Confirmed",
  "Packed",
  "Shipped",
  "Out for Delivery",
  "Delivered",
];

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { authToken } = useStore();
  const queryClient = useQueryClient();

  const [refundReason, setRefundReason] = useState("");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const {
    data: order,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["order", id, authToken],
    queryFn: () => fetchOrderDetail(id ?? "", authToken ?? ""),
    enabled: Boolean(id && authToken),
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(id ?? "", authToken ?? ""),
    onSuccess: () => {
      setActionMessage("Order cancelled and reserved stock released.");
      queryClient.invalidateQueries({ queryKey: ["order", id] });
      queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (err: Error) => setActionMessage(err.message),
  });

  const refundMutation = useMutation({
    mutationFn: () => requestOrderRefund(id ?? "", refundReason, authToken ?? ""),
    onSuccess: () => {
      setRefundReason("");
      setActionMessage("Return / refund request submitted for review.");
    },
    onError: (err: Error) => setActionMessage(err.message),
  });

  if (!authToken) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-navy">Sign in required</h1>
        <p className="mt-2 text-sm text-ink/70">
          Please sign in to view your order details and invoice.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-ink/70">
        Loading order details...
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-navy">Order Not Found</h1>
        <Link
          to="/orders"
          className="mt-4 inline-block text-sm font-semibold text-blush hover:underline"
        >
          &larr; Back to My Orders
        </Link>
      </div>
    );
  }

  const currentStepIdx = ORDER_STEPS.indexOf(order.status);
  const canCancel =
    order.status === "Placed" || order.status === "Confirmed";
  const payment = order.payments[0];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/orders"
        className="text-sm font-medium text-blush hover:underline"
      >
        &larr; Back to My Orders
      </Link>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">
            Order {order.order_number}
          </h1>
          <p className="mt-1 text-xs text-ink/65">
            Placed on {formatIST(order.created_at)} (IST)
            {order.tracking_number &&
              ` • Tracking: ${order.tracking_number}`}
          </p>
        </div>

        {canCancel && (
          <button
            type="button"
            disabled={cancelMutation.isPending}
            onClick={() => cancelMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <XCircle className="h-4 w-4" />
            {cancelMutation.isPending ? "Cancelling..." : "Cancel Order"}
          </button>
        )}
      </div>

      {actionMessage && (
        <div className="mt-4 rounded-2xl bg-lavender px-4 py-3 text-sm font-medium text-navy">
          {actionMessage}
        </div>
      )}

      {/* Live Status Stepper */}
      <section className="mt-6 rounded-3xl border border-blush/15 bg-pure-white p-6 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-wider text-navy">
          Order Status
        </h2>
        {order.status === "Cancelled" || order.status === "Refunded" ? (
          <div className="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
            Status: {order.status}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-6">
            {ORDER_STEPS.map((step, idx) => {
              const reached = currentStepIdx >= idx;
              return (
                <div
                  key={step}
                  className={`flex flex-col items-center rounded-2xl p-3 text-center ${
                    reached
                      ? "bg-lavender text-navy ring-1 ring-blush/30"
                      : "bg-slate-50 text-ink/45"
                  }`}
                >
                  <CheckCircle2
                    className={`h-5 w-5 ${
                      reached ? "text-blush" : "text-ink/30"
                    }`}
                  />
                  <span className="mt-1.5 text-xs font-semibold">{step}</span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Itemized Invoice View */}
      <section className="mt-6 rounded-3xl border border-blush/15 bg-pure-white p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-blush/15 pb-4">
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
            <FileText className="h-5 w-5 text-blush" />
            Itemized Invoice (INR)
          </h2>
          <span className="text-xs font-semibold text-ink/65">
            {order.order_number}
          </span>
        </div>

        <div className="mt-4 grid gap-6 sm:grid-cols-2 text-xs text-ink/80">
          <div>
            <h3 className="font-bold text-navy">Shipping Address</h3>
            <p className="mt-1">
              {order.shipping_address_snapshot.full_name} &bull;{" "}
              {order.shipping_address_snapshot.phone}
            </p>
            <p>
              {order.shipping_address_snapshot.line1}
              {order.shipping_address_snapshot.line2
                ? `, ${order.shipping_address_snapshot.line2}`
                : ""}
            </p>
            <p>
              {order.shipping_address_snapshot.city},{" "}
              {order.shipping_address_snapshot.state} -{" "}
              {order.shipping_address_snapshot.pincode}
            </p>
          </div>

          {payment && (
            <div className="rounded-2xl bg-lavender/60 p-4">
              <h3 className="flex items-center gap-1.5 font-bold text-navy">
                <ShieldCheck className="h-4 w-4 text-blush" />
                Payment Summary
              </h3>
              <p className="mt-1">
                Mode:{" "}
                <strong>
                  {payment.is_partial_cod
                    ? "Partial COD (50/50)"
                    : "Full Online Payment"}
                </strong>{" "}
                ({payment.status})
              </p>
              <p>Advance Paid: {formatINR(payment.advance_paid)}</p>
              <p className="font-bold text-navy">
                Balance Due on Delivery: {formatINR(payment.balance_due)}
              </p>
            </div>
          )}
        </div>

        <div className="mt-6 divide-y divide-blush/10 border-t border-blush/15">
          {order.items.map((item) => (
            <div key={item.id} className="py-3.5 text-sm">
              <div className="flex justify-between gap-4">
                <div>
                  <span className="font-semibold text-navy">
                    {item.product_name_snapshot}
                  </span>{" "}
                  <span className="text-xs text-ink/60">
                    &times; {item.quantity} (GST {Number(item.gst_rate_snapshot)}
                    %)
                  </span>
                </div>
                <span className="font-bold text-navy">
                  {formatINR(item.line_total)}
                </span>
              </div>

              {item.gift_wrap && (
                <div className="mt-1 flex items-center gap-2 text-xs text-blush">
                  <Gift className="h-3.5 w-3.5" />
                  Gift Wrapped (+{formatINR(item.gift_wrap_charge_snapshot)})
                  {item.gift_message && ` — "${item.gift_message}"`}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-2 border-t border-blush/15 pt-4 text-sm">
          <div className="flex justify-between text-ink/75">
            <span>Subtotal</span>
            <span>{formatINR(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-emerald-700">
            <span>Discount</span>
            <span>-{formatINR(order.discount)}</span>
          </div>
          <div className="flex justify-between text-ink/75">
            <span>Gift Wrapping</span>
            <span>{formatINR(order.gift_wrap_charge)}</span>
          </div>
          <div className="flex justify-between text-ink/75">
            <span>Delivery Fee</span>
            <span>{formatINR(order.delivery_fee)}</span>
          </div>
          <div className="flex justify-between border-t border-blush/20 pt-2 text-base font-bold text-navy">
            <span>Order Total</span>
            <span>{formatINR(order.total)}</span>
          </div>
        </div>
      </section>

      {/* Return / Refund Request Form */}
      <section className="mt-6 rounded-3xl border border-blush/15 bg-lavender/50 p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-navy">
          <RotateCcw className="h-4 w-4 text-blush" />
          Request Return / Refund
        </h2>
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            refundMutation.mutate();
          }}
          className="mt-3 flex flex-col gap-3 sm:flex-row"
        >
          <input
            required
            minLength={5}
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
            placeholder="Describe reason (e.g., damaged outer seal on delivery)..."
            className="flex-1 rounded-xl border border-blush/25 bg-pure-white px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={refundMutation.isPending}
            className="rounded-full bg-navy px-5 py-2 text-xs font-semibold text-pure-white hover:bg-blush disabled:opacity-50"
          >
            {refundMutation.isPending ? "Submitting..." : "Submit Request"}
          </button>
        </form>
      </section>
    </div>
  );
}
