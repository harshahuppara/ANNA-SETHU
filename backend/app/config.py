import os
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL", "").strip()
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "").strip()
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
BREVO_SMTP_KEY = os.getenv("BREVO_SMTP_KEY", "").strip()
BREVO_SENDER_EMAIL = os.getenv("BREVO_SENDER_EMAIL", "").strip()
BREVO_SMTP_LOGIN = os.getenv("BREVO_SMTP_LOGIN", BREVO_SENDER_EMAIL).strip()
ADMIN_PASSCODE = os.getenv("ADMIN_PASSCODE", "ADMIN2026").strip()

FUEL_PRICE_INR = float(os.getenv("FUEL_PRICE_INR", "102.0"))
VEHICLE_EFFICIENCY_KM_PER_L = float(os.getenv("VEHICLE_EFFICIENCY_KM_PER_L", "14.0"))
VOLUNTEER_RATE_PER_KM_INR = float(os.getenv("VOLUNTEER_RATE_PER_KM_INR", "10.0"))
VOLUNTEER_BASE_FEE_INR = float(os.getenv("VOLUNTEER_BASE_FEE_INR", "20.0"))
VOLUNTEER_DISTANCE_MODE = os.getenv("VOLUNTEER_DISTANCE_MODE", "one_way").strip()
VOLUNTEER_FUNDING_SOURCE = os.getenv("VOLUNTEER_FUNDING_SOURCE", "recipient").strip()
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]
