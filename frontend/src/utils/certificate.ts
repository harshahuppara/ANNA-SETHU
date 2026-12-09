export function downloadFoodHeroCertificate(params: {
  donorName: string;
  portionsRescued: number;
  co2SavedKg: number;
}) {
  const { donorName, portionsRescued, co2SavedKg } = params;
  const dateStr = new Date().toLocaleDateString("en-IN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="580" viewBox="0 0 900 580">
  <rect width="900" height="580" fill="#f8fafc"/>
  <rect x="24" y="24" width="852" height="532" rx="24" fill="#ffffff" stroke="#059669" stroke-width="6"/>
  <rect x="40" y="40" width="820" height="500" rx="18" fill="none" stroke="#d1fae5" stroke-width="2"/>
  <text x="450" y="105" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="#059669" letter-spacing="4">ANNA SETHU • SURPLUS FOOD RESCUE</text>
  <text x="450" y="160" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="bold" fill="#0f172a">Food Hero Impact Certificate</text>
  <text x="450" y="215" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#475569">This certificate is proudly presented to</text>
  <text x="450" y="270" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="bold" fill="#047857">${donorName.replace(/&/g, "&amp;")}</text>
  <line x1="220" y1="290" x2="680" y2="290" stroke="#cbd5e1" stroke-width="2"/>
  <text x="450" y="335" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" fill="#334155">For preventing food waste and nourishing communities across India</text>
  <rect x="190" y="370" width="240" height="86" rx="14" fill="#ecfdf5" stroke="#a7f3d0"/>
  <text x="310" y="408" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#059669">${portionsRescued}+ Meals</text>
  <text x="310" y="436" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#047857">Surplus Portions Rescued</text>
  <rect x="470" y="370" width="240" height="86" rx="14" fill="#ecfdf5" stroke="#a7f3d0"/>
  <text x="590" y="408" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#059669">${co2SavedKg} kg CO2e</text>
  <text x="590" y="436" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#047857">Emissions Prevented (Est.)</text>
  <text x="450" y="510" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#64748b">Issued on ${dateStr} • Anna Sethu Hackathon Prototype</text>
</svg>`;

  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `AnnaSethu_FoodHero_${donorName.replace(/[^a-zA-Z0-9]/g, "_")}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}
