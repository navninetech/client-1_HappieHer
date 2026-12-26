# HappiHer Engineering Rules

> **"Your Cycle. Your Comfort. Your Happiness."**

All contributors and AI assistants working in this repository MUST strictly follow these rules:

1. **Backend-Only Pricing in INR (₹)**
   - All product prices, custom box totals, gift-wrapping charges, coupon discounts, shipping fees, and order totals MUST be calculated strictly on the backend in Indian Rupees (`INR` / `₹`).
   - Never trust client-submitted prices, totals, or discount amounts. Store and compute monetary values safely (e.g., `Decimal` or integer paise).

2. **Pydantic Validation & RBAC Enforcement**
   - Every FastAPI endpoint MUST validate all request bodies, query parameters, and response payloads using Pydantic v2 schemas.
   - Every protected endpoint MUST enforce Role-Based Access Control (RBAC) distinguishing `customer` vs `admin` (and `guest` for public routes). Customers must never access admin routes or another customer's data.

3. **Zero Hardcoded Secrets**
   - Never hardcode API keys, database credentials, webhook secrets, OAuth client secrets, JWT signing keys, or service tokens anywhere in source code, tests, or config files.
   - All secrets MUST be loaded from environment variables (via `.env` locally, never committed) and documented in `.env.example`.

4. **Consistent Partial COD (50/50) Terminology**
   - Always refer to the split Cash on Delivery payment option consistently as **Partial COD (50/50)** across UI copy, API schemas, database models, documentation, and notifications (50% advance paid online via Razorpay + 50% balance due on delivery).

5. **IST (`Asia/Kolkata`) for All Dates & Schedules**
   - All dates, timestamps, purchase-based reminder schedules, Google Calendar sync events, and reporting windows MUST use **IST (`Asia/Kolkata`)** (`+05:30`).
   - Always use timezone-aware datetimes (`zoneinfo.ZoneInfo("Asia/Kolkata")`) on the backend and format/display dates in IST on the frontend.
