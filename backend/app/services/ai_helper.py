from app.models import AiAssistResponse, FoodCategory


async def generate_donation_suggestion(
    hint: str,
    image_name: str | None = None,
    image_base64: str | None = None,
) -> AiAssistResponse:
    """Rule-based food suggestion fallback (no Gemini API key used)."""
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
