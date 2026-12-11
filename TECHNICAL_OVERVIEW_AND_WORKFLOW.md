# Anna Sethu — Technical Stack & End-to-End Workflow Guide

A quick, presentation-ready guide explaining **every technology used** in **Anna Sethu** and **how the complete system works** with a real example.

---

## Part 1: Technical Stack (Quick Viva / Presentation Notes)

### 1. Frontend (User Interface)
- **React 18 + TypeScript + Vite:** Builds the fast, interactive single-page web app. Uses `React.lazy()` code splitting so mobile phones load the Home Page quickly (`~361 kB` main chunk) and only load heavy charts/dashboards when needed.
- **Tailwind CSS:** Utility-first styling for responsive layouts, frosted-white glass cards over the full-bleed **Anna Sethu** illustration, and clean emerald-green accents.
- **Lucide React:** Crisp minimalist icons across all dashboards.
- **Recharts:** Renders the interactive **AreaChart** (Weekly Listed vs. Delivered Portions) and **BarChart** (Portions by Category) on the Impact Analytics page.
- **Multi-Language Support (`i18n.ts`):** Instant **English / ಕನ್ನಡ (Kannada) / हिंदी (Hindi)** switcher in the top bar.

### 2. Backend (Server & Logic)
- **Python 3.12 + FastAPI + Uvicorn:** High-speed REST API server (`https://anna-sethu-az60.onrender.com`) handling all business logic, validation, and database writes.
- **Pydantic:** Validates all incoming JSON requests (quantities, deadlines, emails, organization details) and formats responses cleanly.
- **HTTPX:** Asynchronous HTTP client used by FastAPI to call Brevo Email API and Gemini Vision API.

### 3. Database
- **Supabase (Managed PostgreSQL):** Stores all persistent data across 5 relational tables:
  1. `organizations` (donors, recipients, coordinates, phone, email, avatar)
  2. `donations` (food items, category, total & remaining portions, prep time, deadline, photo, price/free, allergens)
  3. `recipient_needs` (urgency, preferred category, quantity needed)
  4. `deliveries` (claimed portions, transport mode, volunteer rider, distance, fuel cost, status)
  5. `incidents` (safety/delivery discrepancy logs)
- **Security:** Row Level Security (RLS) is enabled on all 5 public tables, and secret keys are stored strictly in environment variables (never in frontend code or GitHub).

### 4. Email OTP Verification Service
- **Brevo (formerly Sendinblue) HTTPS API:** Sends real 6-digit verification OTP emails (`https://api.brevo.com/v3/smtp/email` over port `443`, which works reliably on Render's free tier without SMTP port blocking).
- **Free Tier:** Up to **300 free emails/day** to any user's email address, sent from `the.noetist@gmail.com`.

### 5. Maps, Geocoding & Shortest Route Engine
- **Leaflet + CARTO Voyager & Esri Satellite:** Displays an interactive all-India street map (powered by `VITE_CARTO_API_KEY`) with a 1-click **Street Map / Satellite** toggle, plus optional **Google Maps JS API** support.
- **Nominatim (OpenStreetMap Geocoder):** Converts any Indian city + street address typed during registration into real latitude & longitude coordinates.
- **OSRM (Open Source Routing Machine):** Computes the **actual road-following shortest driving route**, distance (km), and travel time (minutes) between donor and recipient, with a **1.32× Haversine** fallback if offline.
- **Fuel Cost Formula:** `Estimated Fuel Cost = (Route Distance / 14 km/L) × ₹102/L`.

### 6. AI & Smart Matching
- **Google Gemini 2.0 Flash (Vision API):** Analyzes uploaded leftover food photos when the donor clicks **Scan Photo with AI** to auto-fill food name, Veg/Non-Veg category, portions, allergens, and storage notes (with a deterministic rule-based fallback).
- **Weighted Smart Matching Formula:**
  `Match Score = 100 × (0.30 × Urgency + 0.25 × Distance + 0.20 × Quantity Fit + 0.15 × Time Fit + 0.10 × Reliability)`
- **Urgent Rescue & Auto-Free Rule:** Dishes with `< 60 mins` left show a pulsing **Urgent** badge; discounted dishes with `≤ 30 mins` left automatically switch to **AUTO-FREE**.

### 7. Cloud Hosting & Deployment
- **GitHub:** Hosts the source code repository (`harshahuppara/ANNA-SETHU`).
- **Render.com:**
  - **Web Service (`anna-sethu-api`):** Runs Python FastAPI (`uvicorn`).
  - **Static Site (`anna-sethu-web`):** Builds and serves the React + Vite frontend (`dist/`), auto-redeploying whenever code is pushed to GitHub.

---

## Part 2: Complete Project Workflow (With an Example)

Let's walk through a real end-to-end scenario in **Shivamogga**:

### Step 1: Donor Registers & Verifies Email
- **Actor:** *Ramesh*, manager of **Royal Palace Hotel** in *Shivamogga*.
- **Action:** Clicks **Donor Board** $\rightarrow$ enters Name (`Ramesh`), Workspace (`Royal Palace Hotel`), Category (`Hotel`), City (`Shivamogga`), Address (`BH Road, Shivamogga`), Phone (`+919845099887`), optional Profile Photo, and Email (`ramesh.hotel@gmail.com`).
- **What happens technically:**
  1. Clicking **Send Email OTP** calls FastAPI `POST /auth/send-email-otp` $\rightarrow$ **Brevo API** sends a 6-digit code to `ramesh.hotel@gmail.com`.
  2. Ramesh enters the OTP $\rightarrow$ `POST /auth/verify-email-otp` confirms it.
  3. **Nominatim** converts `BH Road, Shivamogga, India` to latitude/longitude, and `POST /organizations/register` saves Royal Palace Hotel to **Supabase (`organizations` table)**.

### Step 2: Donor Uploads Leftover Food Table + Photo
- **Action:** Inside the Donor Workspace, Ramesh uploads a photo of leftover wedding trays and clicks **Scan Photo with AI**.
- **What happens technically:**
  1. **Gemini Vision** inspects the photo and suggests `"South Indian Veg Pulao & Dal Trays"`, `Cooked Veg`, `50 portions`, `"Keep above 65°C"`.
  2. Ramesh adds a second row in the **Food Donation Table**: `"Assorted Sweet Buns"` (`25 portions`, `Prep: 2 hrs ago`), toggles **Low Price (`₹15/portion`)** on the buns while keeping the Pulao **FREE**, and clicks **Publish Food List (2)**.
  3. FastAPI `POST /donations` saves both rows into **Supabase (`donations` table)**.

### Step 3: Recipient Discovers Food & Shortest Route
- **Actor:** *Meera*, coordinator at **Sneha Children's Orphanage** (`Vidyanagar, Shivamogga`).
- **Action:** Clicks **Recipient Board** $\rightarrow$ registers/logs in with Email OTP (if she logs in again later with the same phone/email, **returning-user matching** loads her existing profile & history!).
- **What happens technically:**
  1. Both uploaded items appear immediately on the **Home Page** and **Recipient Board** with **Green Pure-Veg** dots, uploaded photos, and `"Prepared 1 hr ago"`.
  2. The **DualMapView** automatically highlights the shortest-distance donor, calls **OSRM**, and draws a blue road route showing `Shortest: 2.8 km • 8 min • Est. Fuel: ₹20.4`.
  3. Meera clicks the Pulao card $\rightarrow$ **FoodDetailModal** opens showing the uploaded photo, donor phone number, and **Call / WhatsApp / Message** buttons.

### Step 4: Partial Claim, Volunteer Rider & Handover
- **Action:** Meera only needs **30 of the 50 portions** for 30 children, selects **Volunteer Run**, and clicks **Reserve 30 Portions**.
- **What happens technically:**
  1. `POST /donations/{id}/claim` atomically reduces `remaining_quantity` from `50` to `20` (so another shelter can still claim the remaining 20!) and creates a record in **Supabase (`deliveries` table)**.
  2. A student in the **Volunteer Riders** tab accepts the run (`+50 Rescue Points`) and views the shortest route on the map.
  3. At pickup, Ramesh clicks **Mark Picked Up**; on arrival, Meera clicks **Confirm Receipt**.

### Step 5: History, Impact Analytics & Food Hero Certificate
- **What happens technically:**
  1. Only after Meera clicks **Confirm Receipt** does **Impact Analytics** count the 30 meals as delivered—updating the Recharts graphs, **27.0 kg $\text{CO}_2\text{e}$ prevented**, and **15,000 L water conserved**.
  2. Both Ramesh's **Donation History** tab and Meera's **My Claim & Purchase History** tab record the completed transaction permanently in Supabase.
  3. Ramesh clicks **Download Impact Certificate** to save an SVG **Food Hero Certificate** featuring the **Anna Sethu** logo and his rescued meal count.
