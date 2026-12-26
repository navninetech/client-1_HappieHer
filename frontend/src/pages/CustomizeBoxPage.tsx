import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  Gift,
  Minus,
  PackagePlus,
  Plus,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import {
  fetchCategories,
  fetchProducts,
  fetchCartSummary,
  formatINR,
} from "../lib/api";

export default function CustomizeBoxPage() {
  const navigate = useNavigate();
  const { addCustomBoxToCart } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [giftWrap, setGiftWrap] = useState(false);
  const [giftMessage, setGiftMessage] = useState("");
  const [addedBanner, setAddedBanner] = useState(false);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products", "customizable"],
    queryFn: () => fetchProducts({ customizable: true, in_stock: true }),
  });

  const filteredProducts = useMemo(() => {
    if (!selectedCategory) return products;
    return products.filter((p) => p.category_slug === selectedCategory);
  }, [products, selectedCategory]);

  const selectedComponents = useMemo(() => {
    return Object.entries(quantities)
      .filter(([, qty]) => qty > 0)
      .map(([product_id, quantity]) => ({ product_id, quantity }));
  }, [quantities]);

  const { data: summary } = useQuery({
    queryKey: ["custom-box-summary", selectedComponents, giftWrap],
    queryFn: () =>
      fetchCartSummary(
        selectedComponents.length > 0
          ? [
              {
                is_custom_box: true,
                custom_box_components: selectedComponents,
                quantity: 1,
                gift_wrap: giftWrap,
                gift_message: giftMessage || null,
              },
            ]
          : []
      ),
  });

  const updateQty = (productId: string, maxStock: number, delta: number) => {
    setQuantities((prev) => {
      const current = prev[productId] ?? 0;
      const next = Math.max(0, Math.min(maxStock, current + delta));
      return { ...prev, [productId]: next };
    });
  };

  const handleAddBox = () => {
    if (selectedComponents.length === 0) return;
    addCustomBoxToCart(selectedComponents, giftWrap, giftMessage.trim());
    setQuantities({});
    setGiftWrap(false);
    setGiftMessage("");
    setAddedBanner(true);
  };

  const selectedProductDetails = products.filter(
    (p) => (quantities[p.id] ?? 0) > 0
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="rounded-3xl bg-gradient-to-r from-lavender via-pure-white to-blush/15 p-6 sm:p-8 border border-blush/15">
        <div className="inline-flex items-center gap-2 rounded-full bg-pure-white px-3.5 py-1 text-xs font-semibold text-blush shadow-sm">
          <Sparkles className="h-3.5 w-3.5" />
          Build Your Own Care Box
        </div>
        <h1 className="mt-3 text-2xl font-bold text-navy sm:text-4xl">
          Customize Your Box
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-ink/75">
          Pick your favourite sanitary pads, comfort chocolates, and personal
          care essentials across categories. Prices are calculated strictly in
          INR (&#8377;) on the backend.
        </p>
      </div>

      {addedBanner && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm text-emerald-900">
          <span className="flex items-center gap-2 font-medium">
            <Check className="h-4 w-4 text-emerald-600" />
            Your customized HappiHer box has been added to your cart!
          </span>
          <button
            type="button"
            onClick={() => navigate("/cart")}
            className="rounded-full bg-navy px-4 py-1.5 text-xs font-semibold text-pure-white hover:bg-blush"
          >
            Go to Cart &rarr;
          </button>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory("")}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
            selectedCategory === ""
              ? "bg-blush text-pure-white"
              : "bg-lavender text-navy hover:bg-blush/20"
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.slug)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === cat.slug
                ? "bg-blush text-pure-white"
                : "bg-lavender text-navy hover:bg-blush/20"
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Customizable Products Grid */}
        <section className="min-w-0">
          {isLoading ? (
            <div className="rounded-2xl bg-lavender/40 p-10 text-center text-sm text-ink/70">
              Loading customizable products...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl bg-lavender/40 p-10 text-center text-sm text-ink/70">
              No customizable products available in this category.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredProducts.map((product) => {
                const qty = quantities[product.id] ?? 0;
                return (
                  <div
                    key={product.id}
                    className={`flex flex-col justify-between rounded-2xl border p-4 transition-shadow ${
                      qty > 0
                        ? "border-blush bg-lavender/40 shadow-sm"
                        : "border-blush/15 bg-pure-white"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-blush">
                          {product.category_name}
                        </span>
                        <span className="text-[11px] font-medium text-ink/60">
                          Stock: {product.stock_count}
                        </span>
                      </div>
                      <h2 className="mt-1 text-base font-bold text-navy">
                        {product.name}
                      </h2>
                      {product.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-ink/70">
                          {product.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-blush/10">
                      <span className="text-base font-bold text-navy">
                        {formatINR(product.price)}
                      </span>

                      <div className="flex items-center gap-2 rounded-full border border-blush/30 bg-pure-white px-2 py-1">
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, product.stock_count, -1)}
                          disabled={qty <= 0}
                          aria-label={`Remove one ${product.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-navy hover:bg-lavender disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="min-w-[1.5rem] text-center text-sm font-bold text-navy">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, product.stock_count, 1)}
                          disabled={qty >= product.stock_count}
                          aria-label={`Add one ${product.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-full text-navy hover:bg-lavender disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Box Summary Sidebar */}
        <aside className="self-start rounded-3xl border border-blush/20 bg-lavender/60 p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy">
            <PackagePlus className="h-5 w-5 text-blush" />
            Your Custom Box
          </h2>

          {selectedProductDetails.length === 0 ? (
            <p className="mt-4 text-sm text-ink/70">
              Select at least one item from the left to build your box.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5 border-b border-blush/15 pb-4">
              {selectedProductDetails.map((p) => {
                const qty = quantities[p.id] ?? 0;
                return (
                  <li
                    key={p.id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="min-w-0 truncate text-navy">
                      {p.name} &times; {qty}
                    </span>
                    <span className="shrink-0 font-semibold text-navy">
                      {formatINR(Number(p.price) * qty)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Gift Wrap Option */}
          <div className="mt-4 space-y-3 border-b border-blush/15 pb-4">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-sm font-medium text-navy">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={giftWrap}
                  onChange={(e) => setGiftWrap(e.target.checked)}
                  className="h-4 w-4 rounded border-blush/40 text-blush focus:ring-blush"
                />
                <Gift className="h-4 w-4 text-blush" />
                Add Gift Wrapping
              </span>
              <span className="text-xs font-semibold text-blush">
                +{formatINR(summary?.gift_wrap_unit_fee ?? "49")}
              </span>
            </label>

            {giftWrap && (
              <div>
                <label
                  htmlFor="box-gift-msg"
                  className="block text-xs font-semibold text-navy"
                >
                  Personalized Gift Message
                </label>
                <textarea
                  id="box-gift-msg"
                  rows={2}
                  maxLength={250}
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="Write a warm note (max 250 chars)..."
                  className="mt-1 w-full rounded-xl border border-blush/25 bg-pure-white p-2.5 text-xs text-ink focus:border-blush focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Server-Computed Totals */}
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between text-ink/80">
              <span>Box Subtotal</span>
              <span>{formatINR(summary?.subtotal ?? 0)}</span>
            </div>
            {giftWrap && (
              <div className="flex justify-between text-ink/80">
                <span>Gift Wrapping</span>
                <span>{formatINR(summary?.gift_wrap_charge ?? 0)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-blush/15 pt-2 text-base font-bold text-navy">
              <span>Box Total</span>
              <span>
                {formatINR(
                  Number(summary?.subtotal ?? 0) +
                    Number(summary?.gift_wrap_charge ?? 0)
                )}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={selectedComponents.length === 0}
            onClick={handleAddBox}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-blush px-6 py-3 text-sm font-semibold text-pure-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingBag className="h-4 w-4" />
            Add Box to Cart
          </button>
        </aside>
      </div>
    </div>
  );
}
