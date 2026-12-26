import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Gift,
  HeartHandshake,
  PackageCheck,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { Link } from "react-router-dom";
import EmpowermentSection from "../components/EmpowermentSection";
import ProductCard from "../components/ProductCard";
import ReviewsCarousel from "../components/ReviewsCarousel";
import { fetchCategories, fetchProducts } from "../lib/api";

export default function HomePage() {
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const { data: products = [], isLoading: productsLoading } = useQuery({
    queryKey: ["products", "home"],
    queryFn: () => fetchProducts({ sort: "featured" }),
  });

  const featuredProducts = products.slice(0, 4);
  const bestSellers = products.slice(4, 8);
  const periodCareKits = products.filter(
    (p) =>
      p.category_slug === "sanitary-pads-and-kits" ||
      p.name.toLowerCase().includes("kit") ||
      p.name.toLowerCase().includes("box")
  );

  return (
    <div>
      {/* Promotional Strip */}
      <div className="bg-navy px-4 py-2 text-center text-xs font-medium text-pure-white sm:text-sm">
        <span className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1 text-blush">
            <Tag className="h-3.5 w-3.5" />
            Use code <strong>HAPPI15</strong> for 15% off your first box
          </span>
          <span className="hidden sm:inline">&bull;</span>
          <span>Partial COD (50/50) available across India</span>
        </span>
      </div>

      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-lavender via-pure-white to-blush/15">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-2 lg:py-20">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-pure-white px-4 py-1.5 text-xs font-semibold text-blush shadow-sm ring-1 ring-blush/20">
              <Sparkles className="h-3.5 w-3.5" />
              Your Cycle. Your Comfort. Your Happiness.
            </div>
            <h1 className="mt-5 text-3xl font-bold tracking-tight text-navy sm:text-5xl">
              Thoughtful period care, delivered with warmth.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink/80">
              Shop organic sanitary pads, curated period-care kits, comfort
              chocolates, and soothing personal care—or build your own box with
              gift wrapping and flexible Partial COD (50/50).
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 rounded-full bg-blush px-6 py-3 text-sm font-semibold text-pure-white shadow-sm transition-colors hover:bg-navy"
              >
                Shop Essentials
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/customize-box"
                className="inline-flex items-center gap-2 rounded-full border border-navy/20 bg-pure-white px-6 py-3 text-sm font-semibold text-navy transition-colors hover:border-blush hover:text-blush"
              >
                Customize Your Box
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-3xl bg-pure-white p-5 shadow-sm ring-1 ring-blush/15">
              <PackageCheck className="h-6 w-6 text-blush" />
              <h2 className="mt-3 text-sm font-bold text-navy">
                Custom Care Boxes
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink/70">
                Mix pads, chocolates &amp; cramp relief in one box.
              </p>
            </div>
            <div className="rounded-3xl bg-pure-white p-5 shadow-sm ring-1 ring-blush/15">
              <ShieldCheck className="h-6 w-6 text-blush" />
              <h2 className="mt-3 text-sm font-bold text-navy">
                Partial COD (50/50)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink/70">
                Pay 50% advance online &amp; 50% on delivery.
              </p>
            </div>
            <div className="rounded-3xl bg-pure-white p-5 shadow-sm ring-1 ring-blush/15">
              <Gift className="h-6 w-6 text-blush" />
              <h2 className="mt-3 text-sm font-bold text-navy">
                Gift Wrapping
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink/70">
                Add a personal note &amp; premium gift wrap.
              </p>
            </div>
            <div className="rounded-3xl bg-pure-white p-5 shadow-sm ring-1 ring-blush/15">
              <HeartHandshake className="h-6 w-6 text-blush" />
              <h2 className="mt-3 text-sm font-bold text-navy">
                Cycle Reminders
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink/70">
                Opt-in monthly &amp; Google Calendar sync in IST.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-navy">Shop by Category</h2>
            <p className="mt-1 text-sm text-ink/70">
              Curated essentials for every stage of your cycle.
            </p>
          </div>
          <Link
            to="/shop"
            className="text-sm font-semibold text-blush hover:underline"
          >
            View all &rarr;
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={`/shop?category=${encodeURIComponent(cat.slug)}`}
              className="group flex items-center justify-between rounded-2xl border border-blush/20 bg-lavender/60 p-6 transition-colors hover:border-blush hover:bg-lavender"
            >
              <div>
                <h3 className="text-base font-bold text-navy group-hover:text-blush">
                  {cat.name}
                </h3>
                <span className="mt-1 inline-block text-xs font-medium text-ink/65">
                  Explore collection &rarr;
                </span>
              </div>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pure-white text-blush shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold text-navy">Featured Essentials</h2>
          <Link
            to="/shop"
            className="text-sm font-semibold text-blush hover:underline"
          >
            Shop all &rarr;
          </Link>
        </div>

        {productsLoading ? (
          <p className="mt-6 text-sm text-ink/65">Loading products...</p>
        ) : featuredProducts.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-lavender/60 p-6 text-sm text-ink/75">
            No products found yet. Start the FastAPI backend and run the seed
            script to populate HappiHer products.
          </p>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Women's Empowerment Animation Section */}
      <EmpowermentSection />

      {/* Best Sellers */}
      {bestSellers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
          <h2 className="text-2xl font-bold text-navy">Best Sellers</h2>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      )}

      {/* Period-Care Kits */}
      {periodCareKits.length > 0 && (
        <section className="bg-lavender/50 py-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-navy">
                  Period-Care Kits &amp; Boxes
                </h2>
                <p className="mt-1 text-sm text-ink/70">
                  Ready-to-ship monthly kits and customizable favourites.
                </p>
              </div>
              <Link
                to="/shop?category=sanitary-pads-and-kits"
                className="text-sm font-semibold text-blush hover:underline"
              >
                Explore kits &rarr;
              </Link>
            </div>
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {periodCareKits.slice(0, 4).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Customer Reviews Carousel */}
      <ReviewsCarousel />
    </div>
  );
}
