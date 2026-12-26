import { useQuery } from "@tanstack/react-query";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { fetchProducts, formatINR } from "../lib/api";

export default function WishlistPage() {
  const { wishlistIds, removeFromWishlist, moveWishlistToCart } = useStore();

  const { data: products = [], isLoading } = useQuery({
    queryKey: ["products", "wishlist-lookup"],
    queryFn: () => fetchProducts({ sort: "featured" }),
  });

  const wishlistedProducts = products.filter((p) =>
    wishlistIds.includes(p.id)
  );

  if (wishlistIds.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-lavender text-blush">
          <Heart className="h-8 w-8" />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-navy">
          Your Wishlist is Empty
        </h1>
        <p className="mt-2 text-sm text-ink/70">
          Save your favourite pads, period-care kits, and treats to revisit
          anytime.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-block rounded-full bg-blush px-6 py-2.5 text-sm font-semibold text-pure-white hover:bg-navy"
        >
          Browse Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-navy sm:text-3xl">My Wishlist</h1>
      <p className="mt-1 text-sm text-ink/70">
        Move your saved essentials straight into your cart.
      </p>

      {isLoading ? (
        <div className="mt-8 rounded-2xl bg-lavender/40 p-10 text-center text-sm text-ink/70">
          Loading wishlist...
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {wishlistedProducts.map((product) => {
            const inStock = product.stock_count > 0;
            return (
              <div
                key={product.id}
                className="flex flex-col justify-between rounded-2xl border border-blush/15 bg-pure-white p-5 shadow-sm"
              >
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-blush">
                    {product.category_name}
                  </span>
                  <Link
                    to={`/products/${product.slug}`}
                    className="mt-1 block text-base font-bold text-navy hover:text-blush"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-2 text-lg font-bold text-navy">
                    {formatINR(product.price)}
                  </p>
                  <span
                    className={`mt-1 inline-block text-xs font-medium ${
                      inStock ? "text-emerald-700" : "text-rose-600"
                    }`}
                  >
                    {inStock ? "In Stock" : "Out of Stock"}
                  </span>
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-blush/10 pt-4">
                  <button
                    type="button"
                    disabled={!inStock}
                    onClick={() => moveWishlistToCart(product.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-blush px-4 py-2 text-xs font-semibold text-pure-white hover:bg-navy disabled:opacity-50"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Move to Cart
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromWishlist(product.id)}
                    aria-label="Remove from wishlist"
                    className="rounded-full p-2 text-ink/50 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
