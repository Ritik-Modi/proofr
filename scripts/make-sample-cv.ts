// Generates public/sample-cv.pdf: a CV for a made-up student, used by the
// "Try sample CV" button and the parser tests. Every detail is fictional
// (the phone number is a dummy, the email uses the reserved example.com).
// Run: pnpm cv:sample
import { writeFileSync } from "node:fs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

type Line = { text: string; style?: "name" | "heading" | "bold" | "body" | "muted" };

const LINES: Line[] = [
  { text: "Aarav Mehta", style: "name" },
  { text: "Full-stack developer | Final-year B.Tech CSE student", style: "muted" },
  { text: "Jaipur, Rajasthan | +91 98765 43210 | aarav.mehta@example.com | github.com/aarav-demo", style: "muted" },
  { text: "Summary", style: "heading" },
  { text: "Final-year student who ships full-stack TypeScript products. Interested in developer tools and AI apps." },
  { text: "Education", style: "heading" },
  { text: "Malaviya National Institute of Technology (MNIT), Jaipur", style: "bold" },
  { text: "B.Tech in Computer Science and Engineering, CGPA 8.4/10        2022 - 2026" },
  { text: "Delhi Public School, Jaipur - Class XII (CBSE), 92%        2022" },
  { text: "Experience", style: "heading" },
  { text: "Software Engineering Intern at Razorpay        May 2025 - Jul 2025", style: "bold" },
  { text: "- Built an internal dashboard in Next.js and TypeScript for payout reconciliation." },
  { text: "- Wrote Node.js services backed by PostgreSQL and Redis; cut report time by 40%." },
  { text: "Full Stack Developer Intern | Pixelcraft Labs Pvt Ltd | Remote        Dec 2024 - Feb 2025", style: "bold" },
  { text: "- Shipped a React + Tailwind CSS admin panel and REST APIs with Express and MongoDB." },
  { text: "Projects", style: "heading" },
  { text: "CampusConnect - placement tracker for college clubs (Next.js, Prisma, PostgreSQL)", style: "bold" },
  { text: "- Used by 300+ students; deployed on Vercel with GitHub Actions CI." },
  { text: "DevNotes - Markdown notes app with AI summaries (React, FastAPI, OpenAI API)", style: "bold" },
  { text: "Skills", style: "heading" },
  { text: "Languages: TypeScript, JavaScript, Python, C++, SQL" },
  { text: "Frameworks: React, Next.js, Node.js, Express, Tailwind CSS, FastAPI" },
  { text: "Tools: PostgreSQL, MongoDB, Redis, Docker, Git, AWS, Vercel" },
  { text: "Achievements", style: "heading" },
  { text: "- Finalist, Smart India Hackathon 2024." },
  { text: "- Organiser, MNIT open-source club; mentor for Hacktoberfest." },
];

async function main() {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Sample CV - Aarav Mehta (fictional)");
  pdf.setAuthor("Common Ground sample data");
  const page = pdf.addPage([595, 842]); // A4 in points
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let y = 790;
  for (const line of LINES) {
    const style = line.style ?? "body";
    if (style === "heading") y -= 10;
    const size = style === "name" ? 20 : style === "heading" ? 12 : 10;
    const font = style === "body" || style === "muted" ? regular : bold;
    const color = style === "muted" ? rgb(0.35, 0.35, 0.35) : rgb(0.1, 0.1, 0.1);
    // "left        right" lines draw the right part right-aligned, like dates on real CVs.
    const [left, right] = line.text.split(/ {8}/);
    page.drawText(style === "heading" ? left.toUpperCase() : left, { x: 50, y, size, font, color });
    if (right) {
      const width = regular.widthOfTextAtSize(right, size);
      page.drawText(right, { x: 545 - width, y, size, font: regular, color });
    }
    if (style === "heading") {
      page.drawLine({
        start: { x: 50, y: y - 4 },
        end: { x: 545, y: y - 4 },
        thickness: 0.5,
        color: rgb(0.7, 0.7, 0.7),
      });
    }
    y -= style === "name" ? 26 : style === "heading" ? 20 : 15;
  }

  writeFileSync("public/sample-cv.pdf", await pdf.save());
  console.log("Wrote public/sample-cv.pdf");
}

void main();
