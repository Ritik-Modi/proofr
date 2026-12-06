// Cities, sectors and stages. The ids are the `normalized` values on
// location/hometown, interest and stage facts, and the vocabulary that
// startups' `city`, `sectors` and `stage` columns should use.
import type { STAGES } from "@/db/schema";

export type Term = { id: string; name: string; aliases: string[] };

export const REMOTE_ID = "remote";

export const CITIES: Term[] = [
  { id: "bengaluru", name: "Bengaluru", aliases: ["bengaluru", "bangalore", "blr"] },
  { id: "mumbai", name: "Mumbai", aliases: ["mumbai", "bombay", "navi mumbai", "thane"] },
  { id: "delhi", name: "Delhi", aliases: ["delhi", "new delhi", "delhi ncr", "ncr"] },
  { id: "gurugram", name: "Gurugram", aliases: ["gurugram", "gurgaon"] },
  { id: "noida", name: "Noida", aliases: ["noida", "greater noida"] },
  { id: "hyderabad", name: "Hyderabad", aliases: ["hyderabad", "secunderabad"] },
  { id: "chennai", name: "Chennai", aliases: ["chennai"] },
  { id: "pune", name: "Pune", aliases: ["pune"] },
  { id: "kolkata", name: "Kolkata", aliases: ["kolkata", "calcutta"] },
  { id: "jaipur", name: "Jaipur", aliases: ["jaipur"] },
  { id: "ahmedabad", name: "Ahmedabad", aliases: ["ahmedabad"] },
  { id: "indore", name: "Indore", aliases: ["indore"] },
  { id: "kochi", name: "Kochi", aliases: ["kochi", "cochin"] },
  { id: "chandigarh", name: "Chandigarh", aliases: ["chandigarh", "mohali"] },
  { id: "lucknow", name: "Lucknow", aliases: ["lucknow"] },
  { id: "bhopal", name: "Bhopal", aliases: ["bhopal"] },
  { id: "surat", name: "Surat", aliases: ["surat"] },
  { id: "kota", name: "Kota", aliases: ["kota"] },
  { id: "udaipur", name: "Udaipur", aliases: ["udaipur"] },
  { id: "jodhpur", name: "Jodhpur", aliases: ["jodhpur"] },
  { id: "ajmer", name: "Ajmer", aliases: ["ajmer"] },
  { id: "coimbatore", name: "Coimbatore", aliases: ["coimbatore"] },
  { id: "thiruvananthapuram", name: "Thiruvananthapuram", aliases: ["thiruvananthapuram", "trivandrum"] },
  { id: "mysuru", name: "Mysuru", aliases: ["mysuru", "mysore"] },
  { id: "nagpur", name: "Nagpur", aliases: ["nagpur"] },
  { id: "patna", name: "Patna", aliases: ["patna"] },
  { id: "bhubaneswar", name: "Bhubaneswar", aliases: ["bhubaneswar"] },
  { id: "goa", name: "Goa", aliases: ["goa", "panaji"] },
  { id: "dehradun", name: "Dehradun", aliases: ["dehradun"] },
  { id: "varanasi", name: "Varanasi", aliases: ["varanasi"] },
  { id: "guwahati", name: "Guwahati", aliases: ["guwahati"] },
  { id: "visakhapatnam", name: "Visakhapatnam", aliases: ["visakhapatnam", "vizag"] },
  { id: REMOTE_ID, name: "Remote", aliases: ["remote", "work from home", "wfh", "anywhere"] },
];

export const SECTORS: Term[] = [
  { id: "ai", name: "AI", aliases: ["ai", "artificial intelligence", "machine learning", "ml", "llm", "llms", "genai", "gen ai", "generative ai", "ai apps", "ai agents"] },
  { id: "devtools", name: "Developer tools", aliases: ["devtools", "dev tools", "developer tools", "developer tooling", "developer experience", "dx", "open source", "open-source", "infrastructure", "infra"] },
  { id: "b2b-saas", name: "B2B SaaS", aliases: ["b2b saas", "saas", "b2b", "enterprise software", "productivity"] },
  { id: "fintech", name: "Fintech", aliases: ["fintech", "payments", "banking", "lending", "upi", "finance", "insurtech", "wealth"] },
  { id: "edtech", name: "Edtech", aliases: ["edtech", "education", "teaching", "campus", "placements"] },
  { id: "hr-tech", name: "HR and careers", aliases: ["hr tech", "hrtech", "hiring", "recruiting", "recruitment", "careers", "talent"] },
  { id: "healthtech", name: "Healthtech", aliases: ["healthtech", "health", "healthcare", "fitness", "medical", "wellness"] },
  { id: "ecommerce", name: "E-commerce and D2C", aliases: ["ecommerce", "e-commerce", "d2c", "retail", "quick commerce", "marketplace", "marketplaces"] },
  { id: "consumer", name: "Consumer apps", aliases: ["consumer", "consumer apps", "social", "creator economy", "creators"] },
  { id: "climate", name: "Climate and energy", aliases: ["climate", "climate tech", "clean energy", "energy", "ev", "sustainability"] },
  { id: "logistics", name: "Logistics and mobility", aliases: ["logistics", "supply chain", "mobility", "transport"] },
  { id: "gaming", name: "Gaming", aliases: ["gaming", "games", "game dev", "esports"] },
  { id: "security", name: "Security", aliases: ["security", "cybersecurity", "infosec"] },
  { id: "data", name: "Data and analytics", aliases: ["analytics", "data engineering", "data infrastructure", "databases"] },
  { id: "web3", name: "Web3", aliases: ["web3", "crypto", "blockchain"] },
  { id: "agritech", name: "Agritech", aliases: ["agritech", "agriculture", "farming"] },
  { id: "media", name: "Media and content", aliases: ["media", "content", "writing", "podcasts", "youtube"] },
];

const STAGE_NAMES: Record<(typeof STAGES)[number], string> = {
  "pre-seed": "Pre-seed",
  seed: "Seed",
  "series-a": "Series A",
  "series-b+": "Series B+",
};

export const STAGE_TERMS: Term[] = [
  { id: "pre-seed", name: STAGE_NAMES["pre-seed"], aliases: ["pre-seed", "pre seed", "preseed", "idea stage", "very early", "zero to one", "0 to 1", "0-1"] },
  { id: "seed", name: STAGE_NAMES.seed, aliases: ["seed", "seed stage", "early stage", "early-stage"] },
  { id: "series-a", name: STAGE_NAMES["series-a"], aliases: ["series a", "series-a"] },
  { id: "series-b+", name: STAGE_NAMES["series-b+"], aliases: ["series b", "series c", "series b+", "growth stage", "late stage", "scale-up", "scaleup"] },
];
