import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Gift,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { fetchCartSummary, formatINR } from "../lib/api";

export default function CartPage() {
  const {
    cartItems,
    appliedCoupon,
    setAppliedCoupon,
    updateCartItem,
    removeCartItem,
  } = useStore();

  const [couponInput, setCouponInput] = useState(appliedCoupon ?? "");

  const {
    data: summary,
    isLoading,
    isError,
    error,
  } = useQuery({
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
  });

  const handleApplyCoupon = (e: FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    setAppliedCoupon(code || null);
  };

  const handleRemoveCoupon = () => {
    setCouponInput("");
    setAppliedCoupon(null);
  };

  if (cartItems.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-lavender text-blush">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-navy">
          Your Cart is Empty
        </h1>
        <p className="mt-2 text-sm text-ink/70">
          Explore our sanitary pads, period-care kits, or build your own
          customized comfort box.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/shop"
            className="rounded-full bg-blush px-6 py-2.5 text-sm font-semibold text-pure-white hover:bg-navy"
          >
            Shop Products
          </Link>
          <Link
            to="/customize-box"
            className="rounded-full border border-navy/20 bg-pure-white px-6 py-2.5 text-sm font-semibold text-navy hover:border-blush hover:text-blush"
          >
            Customize Your Box
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">
        Shopping Cart
      </h1>
      <p className="mt-1 text-sm text-ink/70">
        All prices and discounts are verified strictly on the backend in INR
        (&#8377;).
      </p>

      {isError && (
        <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {(error as Error)?.message ?? "Unable to load cart summary."}
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        {/* Cart Items */}
        <section className="space-y-4 min-w-0">
          {isLoading && !summary ? (
            <div className="rounded-2xl bg-lavender/40 p-8 text-center text-sm text-ink/70">
              Calculating cart summary...
            </div>
          ) : (
            (summary?.items ?? []).map((item, idx) => {
              const localItem = cartItems[idx];
              if (!localItem) return null;

              return (
                <div
                  key={localItem.localId}
                  className="rounded-2xl border border-blush/15 bg-pure-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-navy">
                          {item.name}
                        </h2>
                        {item.is_custom_box && (
                          <span className="rounded-full bg-lavender px-2.5 py-0.5 text-[11px] font-semibold text-blush">
                            Custom Box
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-ink/65">
                        Unit Price: {formatINR(item.unit_price)} &bull; Stock
                        available: {item.stock_count}
                      </p>

                      {item.is_custom_box &&
                        item.custom_box_components.length > 0 && (
                          <ul className="mt-2 space-y-1 rounded-xl bg-lavender/50 p-3 text-xs text-navy">
                            {item.custom_box_components.map((comp) => (
                              <li
                                key={comp.product_id}
                                className="flex justify-between gap-2"
                              >
                                <span className="truncate">
                                  {comp.name} &times; {comp.quantity}
                                </span>
                                <span className="shrink-0 font-semibold">
                                  {formatINR(comp.line_total)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                      <span className="text-base font-bold text-navy">
                        {formatINR(item.line_subtotal)}
                      </span>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center rounded-full border border-blush/30 bg-pure-white px-2 py-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(localItem.localId, {
                                quantity: Math.max(1, localItem.quantity - 1),
                              })
                            }
                            disabled={localItem.quantity <= 1}
                            aria-label="Decrease quantity"
                            className="p-1 text-navy disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[1.5rem] text-center text-sm font-bold text-navy">
                            {localItem.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartItem(localItem.localId, {
                                quantity: Math.min(
                                  item.stock_count,
                                  localItem.quantity + 1
                                ),
                              })
                            }
                            disabled={localItem.quantity >= item.stock_count}
                            aria-label="Increase quantity"
                            className="p-1 text-navy disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeCartItem(localItem.localId)}
                          aria-label="Remove item"
                          className="rounded-full p-2 text-ink/50 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Gift Wrapping Toggle per Item */}
                  <div className="mt-4 border-t border-blush/10 pt-3">
                    <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-navy">
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={localItem.giftWrap}
                          onChange={(e) =>
                            updateCartItem(localItem.localId, {
                              giftWrap: e.target.checked,
                            })
                          }
                          className="h-4 w-4 rounded border-blush/40 text-blush focus:ring-blush"
                        />
                        <Gift className="h-4 w-4 text-blush" />
                        Add Gift Wrapping (+
                        {formatINR(summary?.gift_wrap_unit_fee ?? "49")})
                      </span>
                      {item.gift_wrap && (
                        <span className="font-semibold text-blush">
                          {formatINR(item.gift_wrap_charge)}
                        </span>
                      )}
                    </label>

                    {localItem.giftWrap && (
                      <input
                        type="text"
                        maxLength={250}
                        value={localItem.giftMessage}
                        onChange={(e) =>
                          updateCartItem(localItem.localId, {
                            giftMessage: e.target.value,
                          })
                        }
                        placeholder="Optional personalized gift message..."
                        className="mt-2 w-full rounded-xl border border-blush/20 bg-lavender/40 px-3 py-2 text-xs text-ink focus:border-blush focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* Itemized Order Summary */}
        <aside className="self-start rounded-3xl border border-blush/20 bg-lavender/60 p-6">
          <h2 className="text-lg font-bold text-navy">Order Summary</h2>

          {/* Coupon Form */}
          <form onSubmit={handleApplyCoupon} className="mt-4">
            <label
              htmlFor="coupon-code"
              className="flex items-center gap-1.5 text-xs font-semibold text-navy"
            >
              <Tag className="h-3.5 w-3.5 text-blush" />
              Coupon Code
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="coupon-code"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="e.g. HAPPI15"
                className="min-w-0 flex-1 rounded-xl border border-blush/25 bg-pure-white px-3 py-2 text-sm uppercase text-navy focus:border-blush focus:outline-none"
              />
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="rounded-xl border border-blush/30 bg-pure-white px-3.5 py-2 text-xs font-semibold text-blush hover:bg-blush hover:text-pure-white"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="submit"
                  className="rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-pure-white hover:bg-blush"
                >
                  Apply
                </button>
              )}
            </div>
            {summary?.coupon_error && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {summary.coupon_error}
              </p>
            )}
            {summary?.applied_coupon_code && (
              <p className="mt-1.5 text-xs font-medium text-emerald-700">
                Coupon <strong>{summary.applied_coupon_code}</strong> applied!
              </p>
            )}
          </form>

          {/* Itemized Totals */}
          <div className="mt-6 space-y-2.5 border-t border-blush/15 pt-4 text-sm">
            <div className="flex justify-between text-ink/80">
              <span>Subtotal</span>
              <span>{formatINR(summary?.subtotal ?? 0)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span>-{formatINR(summary?.discount ?? 0)}</span>
            </div>
            <div className="flex justify-between text-ink/80">
              <span>Gift Wrapping</span>
              <span>{formatINR(summary?.gift_wrap_charge ?? 0)}</span>
            </div>
            <div className="flex justify-between text-ink/80">
              <span>Delivery Fee</span>
              <span>
                {Number(summary?.delivery_fee ?? 0) === 0
                  ? "FREE"
                  : formatINR(summary?.delivery_fee ?? 0)}
              </span>
            </div>
            <div className="flex justify-between border-t border-blush/20 pt-3 text-base font-bold text-navy">
              <span>Total (INR)</span>
              <span>{formatINR(summary?.total ?? 0)}</span>
            </div>
          </div>

          {/* Partial COD (50/50) Breakdown */}
          <div className="mt-4 rounded-2xl bg-pure-white p-3.5 text-xs text-navy ring-1 ring-blush/15">
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4 text-blush" />
              Partial COD (50/50) Option
            </div>
            <p className="mt-1 text-ink/75">
              Pay{" "}
              <strong>{formatINR(summary?.partial_cod_advance ?? 0)}</strong>{" "}
              (50% advance) online &amp;{" "}
              <strong>{formatINR(summary?.partial_cod_balance ?? 0)}</strong>{" "}
              (50% balance) on delivery.
            </p>
          </div>

          <Link
            to="/orders"
            className="mt-6 block w-full rounded-full bg-blush px-6 py-3 text-center text-sm font-semibold text-pure-white transition-colors hover:bg-navy"
          >
            Proceed to Checkout
          </Link>
        </aside>
      </div>
    </div>
  );
}
