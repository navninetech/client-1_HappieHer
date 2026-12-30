import { useEffect, useState } from "react";
import {
  Search,
  Calendar,
  User,
  ShoppingCart,
  ArrowRight,
  Gift,
  Heart,
} from "lucide-react";

const CATEGORIES = [
  { name: "Sanitary Pads", emoji: "🩹", slug: "sanitary-pads" },
  { name: "Skincare", emoji: "🧴", slug: "skincare" },
  { name: "Hair Care", emoji: "🪮", slug: "hair-care" },
  { name: "Wellness", emoji: "🪷", slug: "wellness" },
  { name: "Chocolates", emoji: "🍫", slug: "chocolates" },
  { name: "Gift Boxes", emoji: "🎁", slug: "gift-boxes" },
  { name: "Self-Care", emoji: "💗", slug: "self-care" },
];

const NAV_LINKS = [
  { label: "Home", href: "/", active: true },
  { label: "Shop", href: "/shop", active: false },
  { label: "Customize Your Box", href: "/customize-box", active: false },
  { label: "About Us", href: "/about", active: false },
  { label: "Contact Us", href: "/contact", active: false },
];

const GIRL_LOGO_SRC = "/assets/happiher-girl-mark.png";

function BrandBadge({
  src = GIRL_LOGO_SRC,
  size = "md",
}: {
  src?: string;
  size?: "sm" | "md";
}) {
  const [failed, setFailed] = useState(false);
  const dims = size === "sm" ? "w-10 h-10" : "w-11 h-11";

  return (
    <span
      className={`${dims} rounded-full bg-lavender border border-blush/20 overflow-hidden flex items-center justify-center shadow-sm shrink-0 transition-transform group-hover:scale-105`}
    >
      {!failed ? (
        <img
          src={src}
          alt="HappiHer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-top scale-110"
        />
      ) : (
        <svg viewBox="0 0 28 28" className="w-6 h-6" aria-hidden="true">
          <path
            d="M14 23.5C14 23.5 4.5 17.4 4.5 10.6C4.5 7.4 7 5 10 5C11.8 5 13.3 5.9 14 7.3C14.7 5.9 16.2 5 18 5C21 5 23.5 7.4 23.5 10.6C23.5 17.4 14 23.5 14 23.5Z"
            fill="#C86B85"
          />
          <circle cx="19.5" cy="9.5" r="2.2" fill="#24344D" />
        </svg>
      )}
    </span>
  );
}

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);

    const handler = (e: MediaQueryListEvent) => {
      setPrefersReducedMotion(e.matches);
    };

    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return (
    <div className="min-h-screen bg-pure-white text-ink font-sans overflow-x-hidden">
      <header className="sticky top-0 z-40 bg-pure-white/95 backdrop-blur-md border-b border-pink-soft">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
          <div className="flex items-center justify-between gap-4 w-full min-h-[50px]">
            <a href="/" className="flex items-center gap-3 shrink-0 group">
              <BrandBadge />
              <div className="leading-tight">
                <div className="font-sans text-xl sm:text-2xl font-bold tracking-tight">
                  <span className="text-navy">Happi</span>
                  <span className="text-blush">Her</span>
                </div>
                <p className="text-[11px] sm:text-xs font-medium text-ink/65">
                  A little happiness for her battles.
                </p>
              </div>
            </a>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchQuery.trim()) {
                  window.location.href = `/shop?q=${encodeURIComponent(
                    searchQuery.trim()
                  )}`;
                }
              }}
              className="hidden md:flex items-center w-full max-w-md rounded-full border border-pink-pill/60 bg-pure-white px-4 py-1.5 shadow-sm focus-within:border-blush transition"
            >
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                className="flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-ink/50 outline-none"
              />
              <button
                type="submit"
                aria-label="Search"
                className="w-9 h-9 rounded-full bg-pink-pill hover:bg-pink-pill-hover text-pure-white flex items-center justify-center transition shrink-0"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            <div className="flex items-center gap-3 sm:gap-5 text-navy shrink-0">
              <a
                href="/reminders"
                aria-label="Cycle Reminders"
                className="p-1.5 rounded-full hover:bg-lavender transition"
              >
                <Calendar className="w-6 h-6" />
              </a>
              <a
                href="/account"
                aria-label="Account"
                className="p-1.5 rounded-full hover:bg-lavender transition"
              >
                <User className="w-6 h-6" />
              </a>
              <a
                href="/cart"
                aria-label="Cart"
                className="relative p-1.5 rounded-full hover:bg-lavender transition"
              >
                <ShoppingCart className="w-6 h-6" />
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-blush text-pure-white text-[10px] font-bold flex items-center justify-center px-1">
                  0
                </span>
              </a>
            </div>
          </div>

          <nav className="mt-4 flex items-center justify-center gap-5 sm:gap-10 overflow-x-auto no-scrollbar pb-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className={`whitespace-nowrap text-sm sm:text-[15px] font-semibold pb-1.5 border-b-2 transition ${
                  link.active
                    ? "text-ink border-pink-pill"
                    : "text-ink/75 border-transparent hover:text-blush hover:border-pink-pill/50"
                }`}
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main>
        <section className="w-full px-0 py-0 overflow-hidden">
          <div className="w-full relative overflow-hidden">
            <video
              src="/assets/hero-march.mp4"
              autoPlay={!prefersReducedMotion}
              loop
              muted
              playsInline
              className="block w-full h-auto object-cover"
            />
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 my-2">
          <div className="rounded-3xl bg-pink-soft/80 border border-pink-pill/30 px-6 py-5 sm:px-10 sm:py-6 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-pure-white flex items-center justify-center text-blush shadow-sm shrink-0">
                <Gift className="w-8 h-8" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink/80">
                  Special Offer!
                </p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink leading-tight">
                  Get 20% OFF
                </p>
                <p className="text-xs sm:text-sm text-ink/70">
                  on your first order
                </p>
              </div>
            </div>

            <div className="hidden md:block w-px h-14 bg-blush/25" />

            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-pure-white flex items-center justify-center text-blush shadow-sm shrink-0">
                <Gift className="w-8 h-8" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ink/80">Gift Boxes</p>
                <p className="text-xl sm:text-2xl font-extrabold text-ink leading-tight">
                  From ₹499
                </p>
              </div>
            </div>

            <a
              href="/shop?deals=true"
              className="inline-flex items-center gap-2 bg-pink-pill hover:bg-pink-pill-hover text-ink font-bold text-sm px-6 py-2.5 rounded-full shadow-sm transition shrink-0"
            >
              Shop Deals
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1">
              <div className="rounded-3xl overflow-hidden bg-pure-white">
                <video
                  src="/assets/care-love.mp4"
                  autoPlay={!prefersReducedMotion}
                  loop
                  muted
                  playsInline
                  className="w-full h-auto object-cover mix-blend-multiply"
                />
              </div>
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 text-center lg:text-left lg:pl-6">
              <h2 className="font-hand text-4xl sm:text-5xl font-bold leading-tight text-ink">
                A Little Happiness
                <br />
                <span className="inline-flex items-center gap-2">
                  For Her Battles.
                  <Heart className="w-8 h-8 text-ink inline-block stroke-[2]" />
                </span>
              </h2>

              <p className="mt-4 text-sm sm:text-base text-ink/80 max-w-md mx-auto lg:mx-0">
                Some love and care for my person.
              </p>

              <div className="mt-6">
                <a
                  href="/about"
                  className="inline-flex items-center gap-2 bg-pink-pill hover:bg-pink-pill-hover text-ink font-bold text-sm sm:text-base px-7 py-2.5 rounded-full shadow-sm transition"
                >
                  Learn More
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
          <div className="flex items-center justify-center gap-4 mb-8">
            <div className="h-px flex-1 max-w-[160px] bg-pink-pill/60" />
            <h2 className="font-hand text-3xl sm:text-4xl font-bold text-ink">
              Shop by Category
            </h2>
            <div className="h-px flex-1 max-w-[160px] bg-pink-pill/60" />
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-5 sm:gap-4 text-center">
            {CATEGORIES.map((cat) => (
              <a
                key={cat.slug}
                href={`/shop?category=${cat.slug}`}
                className="group flex flex-col items-center gap-2.5"
              >
                <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-full bg-pink-soft/90 border-2 border-transparent group-hover:border-pink-pill group-hover:scale-105 transition flex items-center justify-center text-3xl shadow-sm">
                  <span role="img" aria-label={cat.name}>
                    {cat.emoji}
                  </span>
                </div>
                <span className="text-xs sm:text-sm font-bold text-ink group-hover:text-blush transition">
                  {cat.name}
                </span>
              </a>
            ))}
          </div>
        </section>
      </main>

      <footer className="relative bg-pink-soft/80 pt-10 pb-8 mt-4 overflow-hidden">
        <svg
          className="absolute -top-10 left-0 w-full h-12 text-pink-soft/80"
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
        >
          <path
            fill="currentColor"
            d="M0,64 C240,120 480,0 720,64 C960,128 1200,16 1440,64 L1440,120 L0,120 Z"
          />
        </svg>

        <div className="max-w-7xl mx-auto px-4 text-center relative z-10">
          <div className="inline-flex items-center gap-2.5 group">
            <BrandBadge size="sm" />
            <span className="font-hand text-3xl font-bold text-ink">
              Happi<span className="text-blush">Her</span>
            </span>
            <Heart className="w-5 h-5 text-ink ml-1" />
          </div>

          <p className="mt-2 text-sm font-semibold text-ink/80">
            Care. Comfort. Happiness.
          </p>
        </div>
      </footer>
    </div>
  );
}
