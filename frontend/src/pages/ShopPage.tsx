import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { fetchCategories, fetchProducts } from "../lib/api";

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [category, setCategory] = useState(searchParams.get("category") ?? "");
  const [minPrice, setMinPrice] = useState(searchParams.get("min_price") ?? "");
  const [maxPrice, setMaxPrice] = useState(searchParams.get("max_price") ?? "");
  const [inStockOnly, setInStockOnly] = useState(
    searchParams.get("in_stock") === "true"
  );
  const [sort, setSort] = useState(searchParams.get("sort") ?? "featured");

  useEffect(() => {
    setSearch(searchParams.get("search") ?? "");
    setCategory(searchParams.get("category") ?? "");
  }, [searchParams]);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: fetchCategories,
  });

  const {
    data: products = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: [
      "products",
      { search, category, minPrice, maxPrice, inStockOnly, sort },
    ],
    queryFn: () =>
      fetchProducts({
        search: search || undefined,
        category: category || undefined,
        min_price: minPrice || undefined,
        max_price: maxPrice || undefined,
        in_stock: inStockOnly ? true : undefined,
        sort,
      }),
  });

  const clearFilters = () => {
    setSearch("");
    setCategory("");
    setMinPrice("");
    setMaxPrice("");
    setInStockOnly(false);
    setSort("featured");
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 border-b border-blush/15 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-navy sm:text-3xl">
            Shop HappiHer
          </h1>
          <p className="mt-1 text-sm text-ink/70">
            All prices in INR (&#8377;). Partial COD (50/50) available at checkout.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="sort-select" className="text-xs font-semibold text-navy">
            Sort:
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-blush/25 bg-pure-white px-3 py-2 text-sm text-navy focus:border-blush focus:outline-none"
          >
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating_desc">Highest Rated</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
        {/* Filters Sidebar */}
        <aside className="space-y-6 rounded-2xl border border-blush/15 bg-lavender/50 p-5 self-start">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-navy">
              <SlidersHorizontal className="h-4 w-4 text-blush" />
              Filters
            </h2>
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-blush hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {/* Search */}
          <div>
            <label
              htmlFor="shop-search"
              className="block text-xs font-semibold text-navy"
            >
              Search
            </label>
            <div className="mt-1.5 flex items-center rounded-xl border border-blush/25 bg-pure-white px-3 py-2">
              <Search className="h-4 w-4 shrink-0 text-ink/50" />
              <input
                id="shop-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Pads, tea, roll-on..."
                className="w-full min-w-0 bg-transparent pl-2 text-sm text-ink focus:outline-none"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label
              htmlFor="shop-category"
              className="block text-xs font-semibold text-navy"
            >
              Category
            </label>
            <select
              id="shop-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-blush/25 bg-pure-white px-3 py-2 text-sm text-navy focus:border-blush focus:outline-none"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range */}
          <div>
            <span className="block text-xs font-semibold text-navy">
              Price Range (&#8377;)
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min ₹"
                aria-label="Minimum price"
                className="w-full min-w-0 rounded-xl border border-blush/25 bg-pure-white px-3 py-2 text-sm text-ink focus:border-blush focus:outline-none"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max ₹"
                aria-label="Maximum price"
                className="w-full min-w-0 rounded-xl border border-blush/25 bg-pure-white px-3 py-2 text-sm text-ink focus:border-blush focus:outline-none"
              />
            </div>
          </div>

          {/* Availability */}
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-navy">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="h-4 w-4 rounded border-blush/40 text-blush focus:ring-blush"
            />
            In Stock Only
          </label>
        </aside>

        {/* Product Grid */}
        <section className="min-w-0">
          {isLoading ? (
            <div className="rounded-2xl bg-lavender/40 p-10 text-center text-sm text-ink/70">
              Loading products...
            </div>
          ) : isError ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800">
              Could not load products from the backend API. Ensure FastAPI is
              running on port 8000.
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl bg-lavender/40 p-10 text-center text-sm text-ink/75">
              No products matched your filters. Try resetting filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
