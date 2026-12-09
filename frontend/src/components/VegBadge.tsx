import type { Donation, FoodCategory } from "../types";

export function isNonVeg(category: FoodCategory) {
  return category === "cooked_nonveg";
}

export function VegBadge({ category }: { category: FoodCategory }) {
  const nonVeg = isNonVeg(category);
  return (
    <span
      title={nonVeg ? "Non-Veg" : "Pure Veg"}
      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border-2 ${
        nonVeg ? "border-rose-600" : "border-emerald-600"
      } bg-white`}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          nonVeg ? "bg-rose-600" : "bg-emerald-600"
        }`}
      />
    </span>
  );
}

export function getEffectivePrice(donation: Donation) {
  const minsLeft = Math.floor(
    (new Date(donation.pickup_deadline).getTime() - Date.now()) / 60000
  );
  const isUrgent = minsLeft > 0 && minsLeft <= 60;
  const autoFreeTriggered =
    donation.is_discounted_sale && minsLeft > 0 && minsLeft <= 30;

  return {
    minsLeft,
    isUrgent,
    autoFreeTriggered,
    effectivePrice: autoFreeTriggered ? 0 : donation.price_inr,
    isFree: !donation.is_discounted_sale || donation.price_inr <= 0 || autoFreeTriggered,
  };
}
