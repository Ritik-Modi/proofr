// College alias dictionary. `id` is the `normalized` value stored on education
// facts, so "JECRC", "JECRC University" and "JECRC Univ." all match the same
// founder record. Unknown institutions fall back to a slug of the name.
// Aliases are matched as whole words; keep bare acronyms unambiguous.
export type CollegeEntry = { id: string; name: string; city: string; aliases: string[] };

export const COLLEGES: CollegeEntry[] = [
  // Rajasthan
  { id: "jecrc-university", name: "JECRC University", city: "jaipur", aliases: ["jecrc university", "jecrc univ", "jecrcu", "jecrc"] },
  { id: "jecrc-foundation", name: "JECRC Foundation", city: "jaipur", aliases: ["jecrc foundation", "jaipur engineering college and research centre", "jaipur engineering college & research centre"] },
  { id: "mnit-jaipur", name: "MNIT Jaipur", city: "jaipur", aliases: ["malaviya national institute of technology", "mnit jaipur", "mnit"] },
  { id: "lnmiit", name: "LNMIIT Jaipur", city: "jaipur", aliases: ["lnmiit", "lnm institute of information technology", "the lnm institute of information technology"] },
  { id: "manipal-university-jaipur", name: "Manipal University Jaipur", city: "jaipur", aliases: ["manipal university jaipur", "muj"] },
  { id: "poornima", name: "Poornima University", city: "jaipur", aliases: ["poornima university", "poornima college of engineering", "poornima institute"] },
  { id: "skit-jaipur", name: "SKIT Jaipur", city: "jaipur", aliases: ["swami keshvanand institute of technology", "skit"] },
  { id: "arya-college", name: "Arya College of Engineering", city: "jaipur", aliases: ["arya college of engineering", "arya college"] },
  { id: "university-of-rajasthan", name: "University of Rajasthan", city: "jaipur", aliases: ["university of rajasthan", "rajasthan university"] },
  { id: "bits-pilani", name: "BITS Pilani", city: "pilani", aliases: ["birla institute of technology and science", "birla institute of technology & science", "bits pilani", "bits goa", "bits hyderabad", "bits"] },
  { id: "iit-jodhpur", name: "IIT Jodhpur", city: "jodhpur", aliases: ["iit jodhpur", "indian institute of technology jodhpur", "iitj"] },
  // IITs
  { id: "iit-bombay", name: "IIT Bombay", city: "mumbai", aliases: ["iit bombay", "iitb", "indian institute of technology bombay"] },
  { id: "iit-delhi", name: "IIT Delhi", city: "delhi", aliases: ["iit delhi", "iitd", "indian institute of technology delhi"] },
  { id: "iit-madras", name: "IIT Madras", city: "chennai", aliases: ["iit madras", "iitm", "indian institute of technology madras"] },
  { id: "iit-kanpur", name: "IIT Kanpur", city: "kanpur", aliases: ["iit kanpur", "iitk", "indian institute of technology kanpur"] },
  { id: "iit-kharagpur", name: "IIT Kharagpur", city: "kharagpur", aliases: ["iit kharagpur", "iit kgp", "iitkgp", "indian institute of technology kharagpur"] },
  { id: "iit-roorkee", name: "IIT Roorkee", city: "roorkee", aliases: ["iit roorkee", "iitr", "indian institute of technology roorkee"] },
  { id: "iit-guwahati", name: "IIT Guwahati", city: "guwahati", aliases: ["iit guwahati", "iitg", "indian institute of technology guwahati"] },
  { id: "iit-hyderabad", name: "IIT Hyderabad", city: "hyderabad", aliases: ["iit hyderabad", "iith", "indian institute of technology hyderabad"] },
  { id: "iit-bhu", name: "IIT (BHU) Varanasi", city: "varanasi", aliases: ["iit bhu", "iit (bhu)", "iit varanasi", "indian institute of technology (bhu)"] },
  // IIITs, NITs and others
  { id: "iiit-hyderabad", name: "IIIT Hyderabad", city: "hyderabad", aliases: ["iiit hyderabad", "iiith", "international institute of information technology hyderabad"] },
  { id: "iiit-delhi", name: "IIIT Delhi", city: "delhi", aliases: ["iiit delhi", "iiitd", "indraprastha institute of information technology"] },
  { id: "iiit-bangalore", name: "IIIT Bangalore", city: "bengaluru", aliases: ["iiit bangalore", "iiitb", "iiit bengaluru", "international institute of information technology bangalore"] },
  { id: "nit-trichy", name: "NIT Trichy", city: "tiruchirappalli", aliases: ["nit trichy", "nit tiruchirappalli", "nitt", "national institute of technology tiruchirappalli"] },
  { id: "nit-surathkal", name: "NIT Surathkal", city: "mangaluru", aliases: ["nit surathkal", "nitk", "national institute of technology karnataka"] },
  { id: "nit-warangal", name: "NIT Warangal", city: "warangal", aliases: ["nit warangal", "nitw", "national institute of technology warangal"] },
  { id: "dtu", name: "Delhi Technological University", city: "delhi", aliases: ["delhi technological university", "dtu", "delhi college of engineering", "dce"] },
  { id: "nsut", name: "NSUT Delhi", city: "delhi", aliases: ["netaji subhas university of technology", "nsut", "nsit", "netaji subhas institute of technology"] },
  { id: "iisc", name: "IISc Bangalore", city: "bengaluru", aliases: ["indian institute of science", "iisc"] },
  { id: "vit-vellore", name: "VIT Vellore", city: "vellore", aliases: ["vellore institute of technology", "vit vellore", "vit university", "vit"] },
  { id: "manipal-mit", name: "Manipal Institute of Technology", city: "manipal", aliases: ["manipal institute of technology", "mit manipal", "manipal academy of higher education"] },
  { id: "srm", name: "SRM Institute of Science and Technology", city: "chennai", aliases: ["srm institute of science and technology", "srm university", "srmist", "srm"] },
  { id: "thapar", name: "Thapar Institute of Engineering and Technology", city: "patiala", aliases: ["thapar institute", "thapar university", "thapar"] },
  { id: "pes-university", name: "PES University", city: "bengaluru", aliases: ["pes university", "pesit", "pes institute of technology"] },
  { id: "rvce", name: "RV College of Engineering", city: "bengaluru", aliases: ["rv college of engineering", "r.v. college of engineering", "rvce"] },
  { id: "pict", name: "Pune Institute of Computer Technology", city: "pune", aliases: ["pune institute of computer technology", "pict"] },
  { id: "coep", name: "COEP Technological University", city: "pune", aliases: ["college of engineering pune", "coep"] },
  { id: "jadavpur", name: "Jadavpur University", city: "kolkata", aliases: ["jadavpur university"] },
  { id: "anna-university", name: "Anna University", city: "chennai", aliases: ["anna university"] },
  { id: "amity", name: "Amity University", city: "noida", aliases: ["amity university", "amity"] },
  { id: "iim-ahmedabad", name: "IIM Ahmedabad", city: "ahmedabad", aliases: ["iim ahmedabad", "iima", "indian institute of management ahmedabad"] },
  { id: "iim-bangalore", name: "IIM Bangalore", city: "bengaluru", aliases: ["iim bangalore", "iimb", "indian institute of management bangalore"] },
  { id: "iim-kozhikode", name: "IIM Kozhikode", city: "kozhikode", aliases: ["iim kozhikode", "iimk", "indian institute of management kozhikode"] },
  { id: "isb", name: "Indian School of Business", city: "hyderabad", aliases: ["indian school of business", "isb hyderabad", "isb"] },
  // Abroad (founders in the seed data studied here)
  { id: "harvard", name: "Harvard University", city: "cambridge-ma", aliases: ["harvard university", "harvard business school", "harvard law school", "harvard kennedy school", "harvard"] },
  { id: "oxford", name: "University of Oxford", city: "oxford", aliases: ["university of oxford", "oxford university"] },
  { id: "uc-berkeley", name: "UC Berkeley", city: "berkeley", aliases: ["uc berkeley", "university of california berkeley", "university of california, berkeley", "berkeley"] },
  { id: "duke", name: "Duke University", city: "durham-nc", aliases: ["duke university"] },
  { id: "rose-hulman", name: "Rose-Hulman Institute of Technology", city: "terre-haute", aliases: ["rose-hulman institute of technology", "rose-hulman", "rose hulman"] },
  { id: "iim-calcutta", name: "IIM Calcutta", city: "kolkata", aliases: ["iim calcutta", "iimc", "indian institute of management calcutta"] },
];
