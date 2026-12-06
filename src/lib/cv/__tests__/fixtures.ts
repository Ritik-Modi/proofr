// Three made-up CVs in different text styles (all people are fictional).

/** Style A: classic one-column PDF export, CAPS headings, "Title at Company". */
export const CLASSIC_CV = `Priya Raghavan
Backend developer | B.Tech IT, final year
Bangalore, India | +91-91234-56789 | priya.r@example.com | linkedin.com/in/priya-demo
EDUCATION
PES University, Bengaluru 2021 – 2025
Bachelor of Technology in Information Technology, CGPA 8.9
Kendriya Vidyalaya, Class XII (CBSE) 2021
EXPERIENCE
Backend Engineering Intern at Zerodha Jan 2025 – Present
• Built Go services for order reporting; moved cron jobs to Kubernetes.
• Wrote PostgreSQL migrations and Redis caching for the dashboard.
Software Developer Intern @ Freshworks Jun 2024 – Aug 2024
• Added GraphQL endpoints to a Java Spring Boot service.
PROJECTS
Ledgerly – expense splitter (React, Node.js, MongoDB)
TECHNICAL SKILLS
Languages: Go, Java, Python, SQL
Backend: Node.js, Express, Spring Boot, GraphQL
Data: PostgreSQL, MongoDB, Redis
ACHIEVEMENTS
• Winner, Smart India Hackathon 2023`;

/** Style B: two-column template flattened to text, pipes and "Company | Title". */
export const PIPES_CV = `ROHAN DESHMUKH
rohan.d@example.com | 9876501234 | Pune
Professional Summary
Frontend engineer who likes design systems and developer tooling.
Work Experience
Pixel Pine Studios | Frontend Developer | Remote | Mar 2023 - Present
- Led the move from CRA to Next.js 14 with TypeScript and Tailwind CSS.
Acme Analytics Pvt. Ltd. | Software Engineer Intern | Pune | Jul 2022 - Dec 2022
- Built charts in React and D3 for a B2B dashboard.
Education
B.E. in Computer Engineering, Pune Institute of Computer Technology (PICT), 2019 - 2023
Skills
React, Next, TypeScript, Redux, Tailwind, Figma, Jest, Vercel
Hackathons
HackIndia 2023 finalist`;

/** Style C: pasted plain text, colon headings, em dashes, company on its own line. */
export const PASTED_CV = `Name: Kabir Singh Sethi
Full-stack developer and founder of a small campus startup. Jaipur.
Contact: +91 7012345678
Experience:
Novabyte Labs
Founding Engineer Jun '23 – Present
Shipped the MVP of a hiring tool in Next.js, Drizzle and Neon DB.
Gupta & Sons Software — Web Developer (2021 – 2022)
Built PHP and MySQL sites for local businesses
Education:
JECRC, Jaipur — B.Tech CSE (2020 - 2024)
Skills: JavaScript, TypeScript, Next.js, Drizzle, PostgreSQL, Docker, AWS, C++
Interests: chess, open source`;
