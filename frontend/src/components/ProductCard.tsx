import { Heart, ShoppingBag, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import { discountPercent, formatINR, type Product } from "../lib/api";

export default function ProductCard({ product }: { product: Product }) {
  const { isWishlisted, toggleWishlist, addToCart } = useStore();
  const wishlisted = isWishlisted(product.id);
  const discount = discountPercent(product.mrp, product.price);
  const inStock = product.stock_count > 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-blush/15 bg-pure-white shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-lavender">
        <Link to={`/products/${product.slug}`} className="block h-full w-full">
          {product.image_urls[0] ? (
            <img
              src={product.image_urls[0]}
              alt={product.name}
              loading="lazy"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : null}
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-lavender via-pure-white to-blush/15 p-4 text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-blush">
              {product.category_name || "HappiHer Care"}
            </span>
          </div>
        </Link>

        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-bold text-pure-white">
            {discount}% OFF
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={wishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-pure-white/90 text-navy shadow-sm transition-colors hover:text-blush"
        >
          <Heart
            className={`h-4 w-4 ${wishlisted ? "fill-blush text-blush" : ""}`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-ink/65">
          <span className="truncate">{product.category_name}</span>
          <span className="flex shrink-0 items-center gap-1 font-medium text-navy">
            <Star className="h-3.5 w-3.5 fill-blush text-blush" />
            {product.average_rating > 0 ? product.average_rating.toFixed(1) : "New"}
          </span>
        </div>

        <Link
          to={`/products/${product.slug}`}
          className="mt-1.5 line-clamp-2 text-sm font-semibold text-navy hover:text-blush"
        >
          {product.name}
        </Link>

        <div className="mt-auto pt-3">
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold text-navy">
              {formatINR(product.price)}
            </span>
            {discount > 0 && (
              <span className="text-xs text-ink/50 line-through">
                {formatINR(product.mrp)}
              </span>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <span
              className={`text-xs font-medium ${
                inStock ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {inStock ? "In Stock" : "Out of Stock"}
            </span>
            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product.id, 1)}
              className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1.5 text-xs font-semibold text-pure-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
