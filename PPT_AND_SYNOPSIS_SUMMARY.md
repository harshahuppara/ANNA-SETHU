# Anna Sethu — Project Summary & PPT Guide (VTU BCD586 Phase-1)

**College:** Jawaharlal Nehru National College of Engineering (JNNCE), Navule, Shivamogga (VTU Affiliated)  
**Department:** Computer Science & Engineering (Data Science)  
**Course:** Community/Societal Project (BCD586) – Phase 1 Review  
**Project Title:** Anna Sethu — AI-Powered Surplus Food Redistribution Platform  

---

## Slide 1: Title Slide
- **College:** Jawaharlal Nehru National College of Engineering (JNNCE), Navule, Shivamogga (VTU Affiliated)
- **Department:** Computer Science & Engineering (Data Science)
- **Project Title:** **Anna Sethu — AI-Powered Surplus Food Redistribution Platform**
- **Placeholders:** Team Members (Name & USN), Guide Name, Academic Year, and JNNCE Logo.

---

## Slide 2: Outline / Agenda
1. Introduction & Motivation
2. Literature Survey
3. Problem Statement
4. Objectives
5. Proposed System Architecture & Workflow
6. Algorithms & Technologies Used
7. Key Features Implemented
8. Hardware & Software Requirements
9. Expected Outcomes & Timeline
10. References

---

## Slide 3: Introduction & Motivation
- **Why this problem:** Every day, edible surplus food from hotels, bakeries, wedding halls, and college canteens is wasted, while nearby orphanages, shelters, and community kitchens struggle for regular meals.
- **How we identified the problem:** Field visits and discussions with local restaurant/canteen staff and shelter coordinators showed that food redistribution currently relies on manual phone calls and WhatsApp groups.
- **Problems gathered:**
  - No live visibility of available surplus food or preparation time.
  - No automated way to match donors with the nearest eligible shelter.
  - Lack of transport cost estimates and partial-quantity splitting (e.g., splitting 120 wedding meal boxes across multiple shelters).

---

## Slide 4: Literature Survey *(Comparison Table)*
*(Table caption goes **above** the table)*

| Existing System / Study | Methodology | Limitations / Gaps |
| :--- | :--- | :--- |
| **Too Good To Go / Olio** | Consumer marketplace for discounted leftover bags | Focused on commercial retail buyers; not built for NGO/orphanage matching |
| **Robin Hood Army / No Food Waste** | Volunteer-driven WhatsApp & helpline coordination | Manual matching; no automated scoring, live route map, or partial splitting |
| **Cold-Chain Logistics Studies** | Industrial supply-chain tracking | Designed for long-haul freight, not hyperlocal cooked food with 2–4 hr expiry |
| **Traditional Charity Portals** | Static web forms & manual admin approval | No AI photo scanning, no real-time road distance, no local language UI |

---

## Slide 5: Problem Statement
Hotels, restaurants, bakeries, and college canteens lack an automated, trustworthy system to redistribute surplus food before spoilage, resulting in avoidable food waste while nearby orphanages and shelters face daily food shortages. **Anna Sethu** solves this by connecting donors, recipients, safety admins, and volunteer couriers through smart weighted matching, real-time map routing, and direct communication.

---

## Slide 6: Objectives
- **To design** a role-based web platform with dedicated **Donor**, **Recipient**, **Admin**, and **Volunteer Rider** interfaces backed by **Supabase PostgreSQL**.
- **To implement** a transparent weighted **Smart Matching Engine** and road-distance fuel cost estimator with all-India interactive mapping.
- **To integrate** AI-assisted food photo scanning (**Gemini Vision**), preparation-time tracking, **Pure Veg / Non-Veg** & allergen filters, and a **Free / Half-Price** toggle with **Last-30-Min Auto-Free** rescue.
- **To enable** **Brevo Email OTP** verification, returning-user **Activity History**, direct **Call / WhatsApp / SMS** coordination, and **English / ಕನ್ನಡ / हिंदी** multi-language support.
- **To evaluate** social and environmental impact (meals delivered, CO2e prevented, water conserved) through live analytics charts and downloadable **Food Hero Impact Certificates**.

---

## Slide 7: Proposed System Architecture
*(Figure caption goes **below** the block diagram)*

```text
[ React + TypeScript + Tailwind Frontend (Render Static Site) ]
      |  * Home Page (Full-bleed UI + Live Meals)
      |  * Donor / Recipient / Admin / Volunteer Boards
      |  * Dual Map (Google Maps / CartoDB Voyager + Satellite + OSRM Routing)
      v  HTTPS REST API
[ Python FastAPI Backend (Render Web Service) ]
      |  * Weighted Matching Engine & Fuel Cost Calculator
      |  * Gemini Vision AI Scanner (with deterministic fallback)
      |  * Brevo HTTPS Email OTP Service
      v
[ Supabase PostgreSQL Database ]
      * Tables: organizations, donations, recipient_needs, deliveries, incidents
```

### End-to-End Data Flow
1. **Register / Login:** Donor or Recipient enters Name, Workspace, City, Address, Phone, optional Profile Photo, and verifies via **Email OTP** (stored in Supabase; returning users automatically load their past history).
2. **List Surplus Food:** Donor adds one or more items in a **Food Donation Table**, uploads a photo (with optional **Scan Photo with AI**), sets hours since preparation, and chooses **FREE** or **Low/Half Price (INR)**.
3. **Live Discovery & Shortest Route:** Food appears immediately on the **Home Page** and **Recipient Board** with **Pure Veg/Non-Veg** badges, live distance, and an interactive **Shortest Road Route** map.
4. **Claim, Pickup & Impact:** Recipient claims full or partial portions, contacts the donor via **Call / WhatsApp / Message** (or assigns a **Volunteer Rider**), confirms delivery, and updates **Impact Analytics**.

---

## Slide 8: Algorithms / Technologies Used
- **Weighted Smart Matching Algorithm:**
  `Match Score = 100 * (0.30 * Urgency + 0.25 * Distance + 0.20 * QuantityFit + 0.15 * TimeFit + 0.10 * Reliability)`
- **Road Distance & Fuel Cost Estimation:**
  - Real road routing via **OSRM** (with 1.32x Haversine urban road fallback) + **Nominatim** Indian address geocoding.
  - `Estimated Fuel Cost = (Route Distance / Vehicle Efficiency) * Fuel Price`
- **Urgent Rescue & Auto-Free Rule:** Listings with `< 60 mins` left show an **Urgent** badge; discounted listings with `<= 30 mins` left automatically become **AUTO-FREE**.
- **Technologies:**
  - **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts, Leaflet
  - **Backend:** Python 3.12, FastAPI, Pydantic, Uvicorn, HTTPX
  - **Database & Services:** Supabase PostgreSQL, Brevo Email API, Gemini Vision API, Render Cloud

---

## Slide 9: Hardware & Software Requirements
- **Hardware Requirements:**
  - Processor: Intel Core i3 / AMD Ryzen 3 or higher
  - RAM: 4 GB minimum (8 GB recommended)
  - Storage: 2 GB free disk space
  - Internet connection + Smartphone/PC for live photo upload and map routing
- **Software Requirements:**
  - OS: Windows 10/11 or Linux
  - Runtime & Tools: Node.js, Python 3.12, VS Code, Git & GitHub
  - Frameworks & Cloud: React + Vite, FastAPI, Supabase PostgreSQL, Render Cloud

---

## Slide 10: Expected Outcomes & Timeline
- **Expected Outcomes:**
  - Faster, organized redistribution of surplus food from kitchens to orphanages and shelters.
  - Quantifiable environmental impact tracking (~0.9 kg CO2e and 500 L water conserved per rescued meal).
  - Accessible local-language interface (**English, Kannada, Hindi**) and CSR motivation via **Food Hero Impact Certificates**.
- **Phase-1 Milestone Plan (Gantt Chart):**
  - *Weeks 1-2:* Problem Identification, Stakeholder Visits & Literature Survey
  - *Weeks 3-4:* UI/UX Design, Database Schema & FastAPI Backend
  - *Weeks 5-6:* Maps, Matching Engine, Email OTP & AI Scanner Integration
  - *Week 7:* Cloud Deployment (Supabase + Render) & End-to-End Testing

---

## Slide 11: References & Thank You
*(IEEE Format)*
1. Food and Agriculture Organization (FAO), *Global Food Losses and Food Waste*, Rome, 2019.
2. S. Tiwari et al., "Smart Food Waste Management and Redistribution System," *IEEE Int. Conf. on Computing & Communication*, 2022.
3. FastAPI Documentation, *High Performance Python Web Framework*, https://fastapi.tiangolo.com.
4. Supabase Documentation, *Open Source Postgres Development Platform*, https://supabase.com/docs.
5. OpenStreetMap & OSRM Project, *Open Source Routing Machine*, https://project-osrm.org.

---

## Quick Formatting Reminders (From BCD586 Guidelines)
- **PPT Slides:** Keep slides visual with minimal text.
- **Synopsis Report (3-6 pages):** Times New Roman (12 pt body, 14 pt bold subheadings, 16 pt bold chapter titles), 1.5 line spacing, 1.25"-1.5" left margin, 1.0" top/bottom/right margins.
- **Captions:** Table captions go **above** tables; Figure captions go **below** figures.
