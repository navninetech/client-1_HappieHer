import { useState, type FormEvent } from "react";
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
} from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useStore } from "../context/StoreContext";

const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "Shop", to: "/shop" },
  { label: "Customize Box", to: "/customize-box" },
  { label: "My Orders", to: "/orders" },
  { label: "Contact", to: "/contact" },
];

export default function Navbar() {
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const navigate = useNavigate();
  const { wishlistIds, cartCount, authToken, setAuthToken } = useStore();

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : "/shop");
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-blush/20 bg-pure-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Logo */}
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2 focus:outline-none"
        >
          <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-lavender ring-1 ring-blush/30">
            <svg
              viewBox="0 0 32 32"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path
                d="M16 27.5s-9.5-5.8-11.8-11.6C2.4 11.4 5.2 6.5 9.8 6.5c2.6 0 4.8 1.5 6.2 3.5 1.4-2 3.6-3.5 6.2-3.5 4.6 0 7.4 4.9 5.6 9.4C25.5 21.7 16 27.5 16 27.5z"
                fill="#C86B85"
              />
              <circle cx="23.5" cy="9.5" r="1.8" fill="#24344D" />
            </svg>
          </span>
          <div className="leading-none">
            <span className="block text-lg font-bold tracking-tight text-navy sm:text-xl">
              Happi<span className="text-blush">Her</span>
            </span>
            <span className="hidden text-[10px] font-medium tracking-wide text-ink/60 sm:block">
              Your Cycle. Your Comfort.
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-5 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `text-sm font-medium transition-colors ${
                  isActive
                    ? "text-blush"
                    : "text-navy hover:text-blush"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Search + Actions */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <form
            onSubmit={handleSearch}
            className="hidden items-center rounded-full border border-blush/25 bg-lavender/60 px-3 py-1.5 md:flex"
          >
            <Search className="h-4 w-4 shrink-0 text-navy/60" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pads, kits, treats..."
              aria-label="Search products"
              className="w-40 bg-transparent pl-2 text-sm text-ink placeholder:text-ink/50 focus:outline-none xl:w-52"
            />
          </form>

          <Link
            to="/wishlist"
            aria-label="Wishlist"
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-navy transition-colors hover:bg-lavender hover:text-blush"
          >
            <Heart className="h-5 w-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blush px-1 text-[10px] font-bold text-pure-white">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            aria-label="Shopping Cart"
            className="relative flex h-9 w-9 items-center justify-center rounded-full text-navy transition-colors hover:bg-lavender hover:text-blush"
          >
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-navy px-1 text-[10px] font-bold text-pure-white">
                {cartCount}
              </span>
            )}
          </Link>

          {/* Account Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setAccountOpen((o) => !o)}
              aria-label="Account menu"
              className="flex h-9 items-center gap-1.5 rounded-full border border-blush/25 bg-lavender/70 px-3 text-xs font-semibold text-navy transition-colors hover:border-blush hover:text-blush"
            >
              <User className="h-4 w-4" />
              <span className="hidden sm:inline">
                {authToken ? "Account" : "Login"}
              </span>
            </button>
            {accountOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-2xl border border-blush/20 bg-pure-white p-2 shadow-lg">
                <Link
                  to="/orders"
                  onClick={() => setAccountOpen(false)}
                  className="block rounded-xl px-3 py-2 text-sm text-navy hover:bg-lavender"
                >
                  My Orders
                </Link>
                <Link
                  to="/customize-box"
                  onClick={() => setAccountOpen(false)}
                  className="block rounded-xl px-3 py-2 text-sm text-navy hover:bg-lavender"
                >
                  Customize Your Box
                </Link>
                <Link
                  to="/notifications"
                  onClick={() => setAccountOpen(false)}
                  className="block rounded-xl px-3 py-2 text-sm text-navy hover:bg-lavender"
                >
                  Notifications &amp; Privacy
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (authToken) setAuthToken(null);
                    setAccountOpen(false);
                  }}
                  className="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-blush hover:bg-lavender"
                >
                  {authToken ? "Sign Out" : "Sign In / Register"}
                </button>
              </div>
            )}
          </div>

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-full text-navy hover:bg-lavender lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-blush/15 bg-pure-white px-4 pb-4 pt-3 lg:hidden">
          <form
            onSubmit={handleSearch}
            className="mb-3 flex items-center rounded-full border border-blush/25 bg-lavender/60 px-3 py-2"
          >
            <Search className="h-4 w-4 shrink-0 text-navy/60" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search pads, kits, treats..."
              aria-label="Search products mobile"
              className="w-full bg-transparent pl-2 text-sm text-ink placeholder:text-ink/50 focus:outline-none"
            />
          </form>
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-sm font-medium ${
                    isActive
                      ? "bg-lavender text-blush"
                      : "text-navy hover:bg-lavender/60"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
