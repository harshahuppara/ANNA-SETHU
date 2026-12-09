import type { Donation, FoodCategory } from "../types";

const CATEGORY_IMAGES: Record<FoodCategory, string[]> = {
  cooked_veg: [
    "/images/buffet-hero.jpg",
    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&auto=format&fit=crop",
  ],
  cooked_nonveg: [
    "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=600&auto=format&fit=crop",
  ],
  bakery: [
    "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&auto=format&fit=crop",
  ],
  packaged: [
    "https://images.unsplash.com/photo-1621939514649-280e2ee25f60?w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1599490659213-e2b9527bd087?w=600&auto=format&fit=crop",
  ],
  raw: [
    "https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&auto=format&fit=crop",
    "https://images.unsplash.com/photo-1610832958506-aa56368176cf?w=600&auto=format&fit=crop",
  ],
};

export function getFoodImage(donation: Pick<Donation, "id" | "category" | "image_url">): string {
  if (donation.image_url && donation.image_url.trim().length > 0) {
    return donation.image_url;
  }
  const pool = CATEGORY_IMAGES[donation.category] || CATEGORY_IMAGES.cooked_veg;
  // Deterministic pick based on donation id so cards show varied fresh food photos
  let hash = 0;
  for (let i = 0; i < donation.id.length; i++) {
    hash = (hash + donation.id.charCodeAt(i)) % pool.length;
  }
  return pool[hash];
}
