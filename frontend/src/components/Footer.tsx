import { Heart, Mail, MapPin, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-blush/20 bg-navy text-pure-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 fill-blush text-blush" />
            <span className="text-lg font-bold tracking-tight">HappiHer</span>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-pure-white/80">
            Your Cycle. Your Comfort. Your Happiness. Thoughtfully curated
            period care, wellness treats, and customizable comfort boxes across
            India.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-blush">
            Explore
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-pure-white/80">
            <li>
              <Link to="/shop" className="hover:text-pure-white">
                Shop All Products
              </Link>
            </li>
            <li>
              <Link to="/customize-box" className="hover:text-pure-white">
                Customize Your Box
              </Link>
            </li>
            <li>
              <Link to="/orders" className="hover:text-pure-white">
                Track My Orders
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-pure-white">
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-blush">
            Policies
          </h3>
          <ul className="mt-3 space-y-2 text-sm text-pure-white/80">
            <li>
              <Link to="/privacy-policy" className="hover:text-pure-white">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-pure-white">
                Terms &amp; Conditions
              </Link>
            </li>
            <li>
              <Link
                to="/hygiene-return-policy"
                className="hover:text-pure-white"
              >
                Hygiene Return Policy
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-blush">
            Support &amp; Trust
          </h3>
          <ul className="mt-3 space-y-2.5 text-sm text-pure-white/80">
            <li className="flex items-center gap-2">
              <Mail className="h-4 w-4 shrink-0 text-blush" />
              <span>care@happiher.in</span>
            </li>
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-blush" />
              <span>Bengaluru, India (IST / Asia/Kolkata)</span>
            </li>
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-blush" />
              <span>Partial COD (50/50) &amp; Razorpay INR</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-pure-white/10 px-4 py-4 text-center text-xs text-pure-white/65">
        &copy; {new Date().getFullYear()} HappiHer. All prices in INR (&#8377;).
      </div>
    </footer>
  );
}
