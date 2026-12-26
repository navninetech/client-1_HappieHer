import { Route, Routes } from "react-router-dom";
import Footer from "./components/Footer";
import Navbar from "./components/Navbar";
import { StoreProvider } from "./context/StoreContext";
import AdminPage from "./pages/AdminPage";
import CartPage from "./pages/CartPage";
import CustomizeBoxPage from "./pages/CustomizeBoxPage";
import HomePage from "./pages/HomePage";
import InfoPage from "./pages/InfoPage";
import NotificationPreferencesPage from "./pages/NotificationPreferencesPage";
import OrderDetailPage from "./pages/OrderDetailPage";
import OrdersPage from "./pages/OrdersPage";
import ProductDetailPage from "./pages/ProductDetailPage";
import ShopPage from "./pages/ShopPage";
import WishlistPage from "./pages/WishlistPage";

export default function App() {
  return (
    <StoreProvider>
      <div className="flex min-h-screen flex-col overflow-x-hidden bg-pure-white text-ink">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/products/:slug" element={<ProductDetailPage />} />
            <Route path="/customize-box" element={<CustomizeBoxPage />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/orders/:id" element={<OrderDetailPage />} />
            <Route
              path="/notifications"
              element={<NotificationPreferencesPage />}
            />
            <Route path="/admin" element={<AdminPage />} />
            <Route
              path="/contact"
              element={
                <InfoPage
                  title="Contact HappiHer"
                  description="Reach our care team at care@happiher.in (Monday to Saturday, 9:00 AM – 7:00 PM IST)."
                />
              }
            />
            <Route
              path="/privacy-policy"
              element={
                <InfoPage
                  title="Privacy Policy"
                  description="HappiHer protects your personal and wellness data in accordance with India's Digital Personal Data Protection Act, 2023."
                />
              }
            />
            <Route
              path="/terms"
              element={
                <InfoPage
                  title="Terms & Conditions"
                  description="All prices are in INR (₹). Partial COD (50/50) requires 50% advance payment online via Razorpay and 50% balance on delivery."
                />
              }
            />
            <Route
              path="/hygiene-return-policy"
              element={
                <InfoPage
                  title="Hygiene Return Policy"
                  description="Due to hygiene standards, opened sanitary and intimate care items are non-returnable unless damaged or defective on delivery."
                />
              }
            />
          </Routes>
        </main>
        <Footer />
      </div>
    </StoreProvider>
  );
}
