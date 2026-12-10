async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const resp = await fetch("/images/anna-sethu-logo.jpg");
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadFoodHeroCertificate(params: {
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
  const logoDataUrl = await loadLogoDataUrl();
  const logoMarkup = logoDataUrl
    ? `<image href="${logoDataUrl}" x="405" y="42" width="90" height="90" clip-path="inset(0% round 45px)"/>`
    : "";

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="620" viewBox="0 0 900 620">
  <rect width="900" height="620" fill="#f8fafc"/>
  <rect x="24" y="24" width="852" height="572" rx="24" fill="#ffffff" stroke="#059669" stroke-width="6"/>
  <rect x="40" y="40" width="820" height="540" rx="18" fill="none" stroke="#d1fae5" stroke-width="2"/>
  ${logoMarkup}
  <text x="450" y="156" text-anchor="middle" font-family="Arial, sans-serif" font-size="15" font-weight="bold" fill="#059669" letter-spacing="4">ANNA SETHU • SURPLUS FOOD RESCUE</text>
  <text x="450" y="205" text-anchor="middle" font-family="Georgia, serif" font-size="38" font-weight="bold" fill="#0f172a">Food Hero Impact Certificate</text>
  <text x="450" y="252" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#475569">This certificate is proudly presented to</text>
  <text x="450" y="305" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" font-weight="bold" fill="#047857">${donorName.replace(/&/g, "&amp;")}</text>
  <line x1="220" y1="325" x2="680" y2="325" stroke="#cbd5e1" stroke-width="2"/>
  <text x="450" y="368" text-anchor="middle" font-family="Arial, sans-serif" font-size="17" fill="#334155">For preventing food waste and nourishing communities across India</text>
  <rect x="190" y="400" width="240" height="86" rx="14" fill="#ecfdf5" stroke="#a7f3d0"/>
  <text x="310" y="438" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#059669">${portionsRescued}+ Meals</text>
  <text x="310" y="466" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#047857">Surplus Portions Rescued</text>
  <rect x="470" y="400" width="240" height="86" rx="14" fill="#ecfdf5" stroke="#a7f3d0"/>
  <text x="590" y="438" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="#059669">${co2SavedKg} kg CO2e</text>
  <text x="590" y="466" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#047857">Emissions Prevented (Est.)</text>
  <text x="450" y="545" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#64748b">Issued on ${dateStr} • Anna Sethu</text>
</svg>`;

  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `AnnaSethu_FoodHero_${donorName.replace(/[^a-zA-Z0-9]/g, "_")}.svg`;
  a.click();
  URL.revokeObjectURL(url);
}
