import json
import httpx
from app.config import GEMINI_API_KEY, OPENROUTER_API_KEY
from app.models import AiAssistResponse, FoodCategory


async def generate_donation_suggestion(
    hint: str,
    image_name: str | None = None,
    image_base64: str | None = None,
) -> AiAssistResponse:
    """
    Smart Camera Food Scanner & Text Assistant.
    Uses Gemini Vision when GEMINI_API_KEY + image_base64 are provided;
    otherwise uses Gemini/OpenRouter text or deterministic demo fallback.
    """
    prompt = (
        "You are a surplus food scanner for Anna Sethu. Analyze the food photo or donor note "
        f"'{hint}' (filename: '{image_name or 'none'}') and return strict JSON with keys: "
        "suggested_food_name (string), suggested_category (one of: cooked_veg, cooked_nonveg, bakery, packaged, raw), "
        "suggested_portions (integer), suggested_storage (string), suggested_allergens (string)."
    )

    if GEMINI_API_KEY:
        try:
            parts: list[dict] = [{"text": prompt}]
            if image_base64 and "," in image_base64:
                header, b64_data = image_base64.split(",", 1)
                mime = "image/jpeg"
                if "image/png" in header:
                    mime = "image/png"
                elif "image/webp" in header:
                    mime = "image/webp"
                parts.append({"inline_data": {"mime_type": mime, "data": b64_data}})

            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key={GEMINI_API_KEY}"
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(url, json={"contents": [{"parts": parts}]})
                if resp.status_code == 200:
                    text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
                    cleaned = text.strip().removeprefix("```json").removesuffix("```").strip()
                    parsed = json.loads(cleaned)
                    return AiAssistResponse(
                        suggested_food_name=parsed["suggested_food_name"],
                        suggested_category=FoodCategory(parsed["suggested_category"]),
                        suggested_portions=int(parsed["suggested_portions"]),
                        suggested_storage=parsed["suggested_storage"],
                        suggested_allergens=parsed.get("suggested_allergens", "Check with kitchen"),
                        source="gemini_vision" if image_base64 else "gemini",
                    )
        except Exception:
            pass

    if OPENROUTER_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.post(
                    "https://openrouter.ai/api/v1/chat/completions",
                    headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}"},
                    json={
                        "model": "google/gemini-2.0-flash-001",
                        "messages": [{"role": "user", "content": prompt}],
                    },
                )
                if resp.status_code == 200:
                    text = resp.json()["choices"][0]["message"]["content"]
                    cleaned = text.strip().removeprefix("```json").removesuffix("```").strip()
                    parsed = json.loads(cleaned)
                    return AiAssistResponse(
                        suggested_food_name=parsed["suggested_food_name"],
                        suggested_category=FoodCategory(parsed["suggested_category"]),
                        suggested_portions=int(parsed["suggested_portions"]),
                        suggested_storage=parsed["suggested_storage"],
                        suggested_allergens=parsed.get("suggested_allergens", "Check with kitchen"),
                        source="openrouter",
                    )
        except Exception:
            pass

    # Deterministic Demo Vision/Text Fallback
    low = f"{hint} {image_name or ''}".lower()
    if any(k in low for k in ["bread", "bun", "cake", "pastry", "bakery", "croissant"]):
        return AiAssistResponse(
            suggested_food_name="Assorted Fresh Bakery Bread & Buns",
            suggested_category=FoodCategory.bakery,
            suggested_portions=25,
            suggested_storage="Keep sealed in dry, food-grade boxes at room temperature",
            suggested_allergens="Contains Gluten, Dairy",
            source="camera_demo_scanner" if image_base64 else "demo_fallback",
        )
    if any(k in low for k in ["chicken", "mutton", "egg", "fish", "nonveg"]):
        return AiAssistResponse(
            suggested_food_name="Freshly Prepared Spiced Biryani & Curry Trays",
            suggested_category=FoodCategory.cooked_nonveg,
            suggested_portions=45,
            suggested_storage="Keep hot above 65°C in insulated steel containers; consume within 3 hours",
            suggested_allergens="Contains Dairy, Spices",
            source="camera_demo_scanner" if image_base64 else "demo_fallback",
        )
    if any(k in low for k in ["pack", "biscuit", "juice", "milk", "snack"]):
        return AiAssistResponse(
            suggested_food_name="Sealed Packaged Snacks & Dry Rations",
            suggested_category=FoodCategory.packaged,
            suggested_portions=40,
            suggested_storage="Store in cool, dry place away from direct sunlight",
            suggested_allergens="May contain Nuts/Dairy",
            source="camera_demo_scanner" if image_base64 else "demo_fallback",
        )
    return AiAssistResponse(
        suggested_food_name="South Indian Vegetarian Meal & Rice Trays",
        suggested_category=FoodCategory.cooked_veg,
        suggested_portions=40,
        suggested_storage="Keep covered above 65°C in clean food-grade containers; consume within 3 hours",
        suggested_allergens="Pure Veg (May contain Dairy/Ghee)",
        source="camera_demo_scanner" if image_base64 else "demo_fallback",
    )
