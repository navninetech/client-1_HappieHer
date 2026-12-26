import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Heart,
  ShieldCheck,
  ShoppingBag,
  Star,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useStore } from "../context/StoreContext";
import {
  discountPercent,
  fetchProductDetail,
  formatINR,
  submitProductReview,
} from "../lib/api";

export default function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { authToken, isWishlisted, toggleWishlist, addToCart } = useStore();
  const queryClient = useQueryClient();

  const [quantity, setQuantity] = useState(1);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const {
    data: product,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["product", slug, authToken],
    queryFn: () => fetchProductDetail(slug ?? "", authToken),
    enabled: Boolean(slug),
  });

  const reviewMutation = useMutation({
    mutationFn: () => {
      if (!product || !authToken) {
        throw new Error("Sign in required");
      }
      return submitProductReview(
        product.id,
        { rating, comment: comment.trim() || undefined },
        authToken
      );
    },
    onSuccess: () => {
      setReviewSuccess(true);
      setReviewError(null);
      setComment("");
      queryClient.invalidateQueries({ queryKey: ["product", slug] });
    },
    onError: (err: Error) => {
      setReviewError(err.message);
      setReviewSuccess(false);
    },
  });

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    reviewMutation.mutate();
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-ink/70">
        Loading product details...
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-navy">Product Not Found</h1>
        <Link
          to="/shop"
          className="mt-4 inline-block text-sm font-semibold text-blush hover:underline"
        >
          &larr; Back to Shop
        </Link>
      </div>
    );
  }

  const discount = discountPercent(product.mrp, product.price);
  const wishlisted = isWishlisted(product.id);
  const inStock = product.stock_count > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link
        to="/shop"
        className="text-sm font-medium text-blush hover:underline"
      >
        &larr; Back to Shop
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        {/* Image */}
        <div className="relative aspect-square overflow-hidden rounded-3xl border border-blush/15 bg-lavender">
          {product.image_urls[0] ? (
            <img
              src={product.image_urls[0]}
              alt={product.name}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
              className="h-full w-full object-cover"
            />
          ) : null}
          <div className="flex h-full w-full items-center justify-center p-8 text-center">
            <span className="text-sm font-semibold uppercase tracking-widest text-blush">
              {product.category_name}
            </span>
          </div>
          {discount > 0 && (
            <span className="absolute left-4 top-4 rounded-full bg-blush px-3 py-1 text-xs font-bold text-pure-white">
              {discount}% OFF
            </span>
          )}
        </div>

        {/* Info */}
        <div className="flex flex-col">
          <span className="text-xs font-semibold uppercase tracking-wider text-blush">
            {product.category_name}
          </span>
          <h1 className="mt-2 text-2xl font-bold text-navy sm:text-3xl">
            {product.name}
          </h1>

          <div className="mt-3 flex items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1 font-semibold text-navy">
              <Star className="h-4 w-4 fill-blush text-blush" />
              {product.average_rating > 0
                ? product.average_rating.toFixed(1)
                : "No ratings yet"}
            </span>
            <span className="text-ink/60">
              ({product.review_count}{" "}
              {product.review_count === 1 ? "review" : "reviews"})
            </span>
          </div>

          <div className="mt-5 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-navy">
              {formatINR(product.price)}
            </span>
            {discount > 0 && (
              <span className="text-base text-ink/50 line-through">
                {formatINR(product.mrp)}
              </span>
            )}
            <span className="text-xs text-ink/60">
              (Incl. {Number(product.gst_rate)}% GST)
            </span>
          </div>

          <div className="mt-4">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                inStock
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-rose-50 text-rose-700"
              }`}
            >
              {inStock
                ? `In Stock (${product.stock_count} available)`
                : "Out of Stock"}
            </span>
          </div>

          {product.description && (
            <p className="mt-5 text-sm leading-relaxed text-ink/80">
              {product.description}
            </p>
          )}

          {/* Actions */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-blush/30 bg-pure-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2 text-sm font-bold text-navy"
                aria-label="Decrease quantity"
              >
                -
              </button>
              <span className="min-w-[2rem] text-center text-sm font-semibold text-navy">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) =>
                    Math.min(Math.max(1, product.stock_count), q + 1)
                  )
                }
                className="px-3.5 py-2 text-sm font-bold text-navy"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product.id, quantity)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-blush px-6 py-3 text-sm font-semibold text-pure-white transition-colors hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
            >
              <ShoppingBag className="h-4 w-4" />
              Add to Cart
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Toggle wishlist"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-blush/30 text-navy hover:border-blush hover:text-blush"
            >
              <Heart
                className={`h-5 w-5 ${wishlisted ? "fill-blush text-blush" : ""}`}
              />
            </button>
          </div>

          <div className="mt-6 rounded-2xl bg-lavender/70 p-4 text-xs leading-relaxed text-navy">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="h-4 w-4 text-blush" />
              Partial COD (50/50) Eligible
            </div>
            <p className="mt-1 text-ink/75">
              Pay 50% advance online via Razorpay and the remaining 50% balance
              upon delivery.
            </p>
          </div>
        </div>
      </div>

      {/* Reviews & Verified Buyer Submission */}
      <section className="mt-14 border-t border-blush/15 pt-10">
        <h2 className="text-xl font-bold text-navy">
          Customer Reviews ({product.review_count})
        </h2>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="space-y-4">
            {product.reviews.length === 0 ? (
              <p className="rounded-2xl bg-lavender/50 p-6 text-sm text-ink/70">
                No reviews yet. Be the first verified buyer to share your
                experience!
              </p>
            ) : (
              product.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-blush/15 bg-pure-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-navy">
                        {rev.reviewer_name}
                      </span>
                      {rev.verified_buyer && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <div className="flex gap-0.5">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="h-3.5 w-3.5 fill-blush text-blush"
                        />
                      ))}
                    </div>
                  </div>
                  {rev.comment && (
                    <p className="mt-2 text-sm text-ink/80">{rev.comment}</p>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Review Submission Form (CAT-09: Delivered order only) */}
          <div className="rounded-2xl border border-blush/20 bg-lavender/50 p-6 self-start">
            <h3 className="text-base font-bold text-navy">Write a Review</h3>
            {!product.can_review ? (
              <p className="mt-2 text-sm leading-relaxed text-ink/75">
                Only customers with a <strong>Delivered</strong> order
                containing this product can submit a verified review.
              </p>
            ) : (
              <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="review-rating"
                    className="block text-xs font-semibold text-navy"
                  >
                    Rating
                  </label>
                  <select
                    id="review-rating"
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-blush/25 bg-pure-white px-3 py-2 text-sm text-navy"
                  >
                    {[5, 4, 3, 2, 1].map((r) => (
                      <option key={r} value={r}>
                        {r} Star{r > 1 ? "s" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="review-comment"
                    className="block text-xs font-semibold text-navy"
                  >
                    Your Review
                  </label>
                  <textarea
                    id="review-comment"
                    rows={3}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share how this helped your comfort..."
                    className="mt-1 w-full rounded-xl border border-blush/25 bg-pure-white p-3 text-sm text-ink focus:border-blush focus:outline-none"
                  />
                </div>

                {reviewError && (
                  <p className="text-xs font-medium text-rose-600">
                    {reviewError}
                  </p>
                )}
                {reviewSuccess && (
                  <p className="text-xs font-medium text-emerald-700">
                    Thank you! Your review has been published.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={reviewMutation.isPending}
                  className="w-full rounded-full bg-blush px-5 py-2.5 text-sm font-semibold text-pure-white hover:bg-navy disabled:opacity-50"
                >
                  {reviewMutation.isPending ? "Submitting..." : "Submit Review"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
