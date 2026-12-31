import type { Claim } from "./review/types";

/**
 * Prepared AI replies for the three sample messages. They are always labelled "Sample".
 * The quote checker still runs on them for real, including on the false claim in "bakery".
 */
export type SampleId = "bakery" | "hinglish" | "clear";
export const SAMPLE_IDS: SampleId[] = ["bakery", "hinglish", "clear"];

export const SAMPLES: Record<SampleId, { text: string; claims: Claim[] }> = {
  bakery: {
    text: "Need a modern 5-page website for my bakery ASAP. Budget is 500.",
    claims: [
      { fieldKey: "purpose", value: "Website for a bakery", quote: "website for my bakery" },
      { fieldKey: "pages", value: "5 pages", quote: "5-page website" },
      { fieldKey: "style", value: "modern", quote: "modern" },
      { fieldKey: "deadline", value: "ASAP", quote: "ASAP" },
      { fieldKey: "budget", value: "500", quote: "Budget is 500" },
      { fieldKey: "features", value: "Online payments", quote: "accept payments" },
    ],
  },
  hinglish: {
    text: "Mujhe apni kapdon ki dukaan ke liye website chahiye, 3 page ki. Photos main bhej dunga. Budget ₹15,000 hai. Login nahi chahiye. Jaldi chahiye.",
    claims: [
      { fieldKey: "purpose", value: "Kapdon ki dukaan ke liye website", quote: "kapdon ki dukaan ke liye website" },
      { fieldKey: "pages", value: "3 page", quote: "3 page ki" },
      { fieldKey: "content", value: "Photos client bhejenge", quote: "Photos main bhej dunga" },
      { fieldKey: "budget", value: "₹15,000", quote: "Budget ₹15,000 hai" },
      { fieldKey: "features", value: "Login nahi", quote: "Login nahi chahiye" },
      { fieldKey: "deadline", value: "Jaldi", quote: "Jaldi chahiye" },
    ],
  },
  clear: {
    text: "I need 4 pages: Home, About, Menu, Contact. Launch on 15 March 2027. Budget is INR 40,000. I will send all text and photos. Customers should book a table online.",
    claims: [
      { fieldKey: "pages", value: "4 pages: Home, About, Menu, Contact", quote: "4 pages: Home, About, Menu, Contact" },
      { fieldKey: "deadline", value: "15 March 2027", quote: "Launch on 15 March 2027" },
      { fieldKey: "budget", value: "INR 40,000", quote: "Budget is INR 40,000" },
      { fieldKey: "content", value: "Client sends all text and photos", quote: "I will send all text and photos" },
      { fieldKey: "features", value: "Book a table online", quote: "Customers should book a table online" },
    ],
  },
};
