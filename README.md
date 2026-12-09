# Anna Sethu — AI-Powered Surplus Food Redistribution Platform

A college hackathon prototype connecting surplus food donors (hotels, restaurants, bakeries, college canteens, wedding halls) with verified recipients (orphanages, shelters, community kitchens, NGOs).

## Key Features
- **One-Click Demo Role Switcher:** Instantly switch between Overview, Donor, Recipient, Safety Admin, and Impact Analytics.
- **Phone OTP Registration (Demo Mode):** Add new dummy hotels or orphanages live on the map using an on-screen 6-digit Demo OTP (no external SMS API required).
- **Smart Weighted Matching Engine:** Transparent rule-based scoring (`30% Urgency + 25% Distance + 20% Quantity Fit + 15% Time Fit + 10% Reliability`) with human-readable explanations and fuel cost estimates.
- **Direct Contact Actions:** Call (`tel:`), WhatsApp (`wa.me` pre-filled with food & OTP details), and SMS (`sms:`) buttons on food listings and deliveries.
- **Dual-Map India Integration:** Uses **Google Maps JS API** when `VITE_GOOGLE_MAPS_API_KEY` is configured, and automatically falls back to **Leaflet + OpenStreetMap** (free, full India coverage, zero API key required).
- **Partial Claims & Pickup OTP:** Recipients can claim partial portions (e.g., 35 of 120 meals) and verify handover with a 4-digit Pickup OTP (`FB-XXXX`).
- **Demo Safety Review & Impact Analytics:** Admin checklist approval workflow and Recharts impact visualizations.

---

## Quick Start

### 1. Start the FastAPI Backend
```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Start the React + Vite Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## Optional Environment Variables
- `backend/.env` (copy from `backend/.env.example`):
  - `GEMINI_API_KEY` or `OPENROUTER_API_KEY` (optional — falls back to deterministic food helper)
  - `SUPABASE_URL` / `SUPABASE_KEY` (optional — falls back to pre-seeded Mysuru demo store)
- `frontend/.env` (copy from `frontend/.env.example`):
  - `VITE_GOOGLE_MAPS_API_KEY` (optional — falls back to OpenStreetMap India via Leaflet)

---

## 3-Minute Hackathon Demo Walkthrough
1. **Landing Page:** Show the live Mysuru rescue stats and click **Add Dummy Org** to register a new hotel or orphanage with Demo Mode Phone OTP.
2. **Donor Tab:** Create a surplus food listing (use **AI Auto-Fill** to populate fields fast).
3. **Safety Admin Tab:** Review the demo food-safety checklist and click **Approve**.
4. **Recipient Tab:** Browse approved food, click **Call / WhatsApp / Message**, claim partial portions on the map, and receive a Pickup OTP (`FB-XXXX`).
5. **Confirm Handover & Impact:** Verify the pickup OTP in Donor Tab $\rightarrow$ click **Confirm Receipt** in Recipient Tab $\rightarrow$ open **Impact** tab to watch charts and $\text{CO}_2\text{e}$ metrics update live.
