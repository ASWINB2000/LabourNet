import type { Trade, TradeSlug } from "./types";

/**
 * Static trade catalogue. The `Trade` table is seeded from this list (prisma/seed.ts), with the slug as the
 * primary key, so client components can render trades without a round trip.
 */
export const trades: Trade[] = [
  { id: "mason", slug: "mason", nameEn: "Mason", nameMl: "മേസൺ", nameHi: "राजमिस्त्री", nameBn: "রাজমিস্ত্রি", typical: [950, 1100], tint: "#EA580C" },
  { id: "helper", slug: "helper", nameEn: "Helper", nameMl: "സഹായി", nameHi: "हेल्पर", nameBn: "হেল্পার", typical: [700, 850], tint: "#0284C7" },
  { id: "plasterer", slug: "plasterer", nameEn: "Plasterer", nameMl: "പ്ലാസ്റ്ററർ", nameHi: "प्लास्टर मिस्त्री", nameBn: "প্লাস্টার মিস্ত্রি", typical: [850, 1000], tint: "#B45309" },
  { id: "tiler", slug: "tiler", nameEn: "Tiler", nameMl: "ടൈലർ", nameHi: "टाइल मिस्त्री", nameBn: "টাইল মিস্ত্রি", typical: [950, 1150], tint: "#0F766E" },
  { id: "bar-bender", slug: "bar-bender", nameEn: "Bar bender", nameMl: "ബാർ ബെൻഡർ", nameHi: "बार बेंडर", nameBn: "বার বেন্ডার", typical: [900, 1050], tint: "#7C3AED" },
  { id: "carpenter", slug: "carpenter", nameEn: "Carpenter", nameMl: "ആശാരി", nameHi: "बढ़ई", nameBn: "কাঠমিস্ত্রি", typical: [1000, 1250], tint: "#CA8A04" },
  { id: "painter", slug: "painter", nameEn: "Painter", nameMl: "പെയിന്റർ", nameHi: "पेंटर", nameBn: "রং মিস্ত্রি", typical: [800, 950], tint: "#E11D48" },
  { id: "electrician", slug: "electrician", nameEn: "Electrician", nameMl: "ഇലക്ട്രീഷ്യൻ", nameHi: "इलेक्ट्रीशियन", nameBn: "ইলেকট্রিশিয়ান", typical: [950, 1200], tint: "#2563EB" },
  { id: "plumber", slug: "plumber", nameEn: "Plumber", nameMl: "പ്ലംബർ", nameHi: "प्लंबर", nameBn: "প্লাম্বার", typical: [900, 1100], tint: "#16A34A" },
];

export const tradeById = (id: TradeSlug): Trade => trades.find((t) => t.id === id) ?? trades[0];

export const isTradeSlug = (s: string): s is TradeSlug => trades.some((t) => t.slug === s);

/** Typical rates shown as hints while posting a job. */
export const typicalRate = (id: TradeSlug) => tradeById(id).typical;
