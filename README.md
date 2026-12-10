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


