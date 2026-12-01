/*
 * Everything the homepage says more than once lives here: the static HTML
 * blocks are rendered from it at build time (src/home/render.js, wired up in
 * vite.config.js), the 3D lobby paints its screens from it, and the
 * machine-readable view and /llms.txt print it as plain text.
 */
import { BREWS } from "../lib/coffee.js";
import { EMAIL, PHONE_DISPLAY } from "../lib/contact.js";

export const SITE = {
  name: "Bolt Interactive",
  legal: "BOLT INTERACTIVE PLT (LLP0019699-LGN)",
  city: "Kuala Lumpur",
  url: "https://bolt-interactive.com/",
  tagline: "AI systems that accelerate executive decision-making.",
  summary:
    "We partner with CEOs, founders and COOs to design and implement AI architectures that reduce operational friction and increase execution speed across the organization.",
};

/** The numbers the site already stands behind, read out like instruments. */
export const READINGS = [
  { value: "+300%", label: "Execution speed" },
  { value: "−85%", label: "Operational friction" },
  { value: "+4.2×", label: "Revenue per employee" },
  { value: "30-50%", label: "Reduction in OpEx" },
  { value: "3×", label: "Onboarding speed" },
  { value: "< 6 mo", label: "Typical ROI timeline" },
];

/**
 * The six strategic initiatives. `screen` picks the animation the matching
 * CRT in the lobby plays (src/home/lobby/screens.js).
 */
export const INITIATIVES = [
  {
    title: "CEO-Level AI Consultation",
    screen: "king",
    description:
      "Strategic advisory to identify high-leverage AI opportunities that align with your long-term business vision and competitive positioning.",
    tags: ["Opportunity mapping", "Competitive positioning", "Long-term vision"],
  },
  {
    title: "Implementation Roadmaps",
    screen: "roadmap",
    description:
      "Detailed execution plans that bridge the gap between executive strategy and technical deployment, ensuring measurable ROI.",
    tags: ["Execution plans", "Technical deployment", "Measurable ROI"],
  },
  {
    title: "Operational Transformation",
    screen: "flow",
    description:
      "Re-engineering core business processes with AI to drastically reduce friction, overhead, and manual intervention.",
    tags: ["Process redesign", "Less overhead", "Automation"],
  },
  {
    title: "Custom AI Architectures",
    screen: "graph",
    description:
      "Designing proprietary AI systems and agentic workflows that create a defensible competitive advantage for your organization.",
    tags: ["Agentic workflows", "Proprietary systems", "Defensible advantage"],
  },
  {
    title: "Executive Dashboards",
    screen: "dash",
    description:
      "Real-time intelligence systems that provide granular visibility and clarity for high-stakes executive decision making.",
    tags: ["Real-time intelligence", "Granular visibility", "Decision support"],
  },
  {
    title: "AI Governance & Risk",
    screen: "shield",
    description:
      "Ensuring your AI initiatives are secure, compliant, and aligned with organizational values and global standards.",
    tags: ["Security", "Compliance", "Global standards"],
  },
];

/** The implementation framework, one command per stage. */
export const STEPS = [
  {
    title: "Strategic Audit",
    command: "bolt audit --friction",
    description:
      "We assess your current operational friction, data readiness, and identify high-value AI insertion points.",
  },
  {
    title: "Architecture Design",
    command: "bolt architect --stack=yours",
    description:
      "We blueprint a custom AI ecosystem that integrates seamlessly with your existing enterprise stack and workflows.",
  },
  {
    title: "Execution & Scale",
    command: "bolt deploy --org-wide",
    description:
      "We lead the technical implementation and oversee organizational change management to ensure adoption.",
  },
];

/** Recent engagements. `art` picks the generative cover (src/home/art.js). */
export const OUTCOMES = [
  {
    sector: "Enterprise Logistics",
    kind: "Supply chain · Operations",
    value: "40% reduction",
    description: "In supply chain operational friction, within three months of the first audit.",
    art: "routes",
    ratio: "4 / 5",
  },
  {
    sector: "FinTech Scaleup",
    kind: "Onboarding · Intelligent agents",
    value: "3× acceleration",
    description: "In customer onboarding speed, with intelligent agents doing the legwork between steps.",
    art: "funnel",
    ratio: "1 / 1",
  },
  {
    sector: "Healthcare Ops",
    kind: "Reporting · Compliance",
    value: "100% compliance",
    description: "Automated regulatory reporting and audit trails, so every submission can be traced to its source.",
    art: "ledger",
    ratio: "5 / 6",
  },
];

/** Things made after hours, kept on the lobby floor and in the footer. */
export const LAB = [
  { id: "math", href: "/math-beauty/", name: "Math·beauty", note: "patterns from simple rules" },
  { id: "kids", href: "/kid-game/", name: "Kid games", note: "eight games for small hands" },
];

export { BREWS };

/* ------------------------------------------------------------------ */
/* Machine-readable index: the same site as terminal lines.            */
/* ------------------------------------------------------------------ */

const GLYPHS = {
  B: ["████ ", "█   █", "████ ", "█   █", "████ "],
  O: [" ███ ", "█   █", "█   █", "█   █", " ███ "],
  L: ["█    ", "█    ", "█    ", "█    ", "█████"],
  T: ["█████", "  █  ", "  █  ", "  █  ", "  █  "],
};

const banner = (word) =>
  [0, 1, 2, 3, 4].map((row) => [...word].map((ch) => GLYPHS[ch][row]).join("  "));

const RULE_WIDTH = 64;
const heading = (name) => {
  const head = `── ${name} `;
  return head + "─".repeat(Math.max(4, RULE_WIDTH - head.length));
};
const field = (key, value, width = 14) => `${key} ${".".repeat(Math.max(2, width - key.length))} ${value}`;

/**
 * The index as [text, role] lines. Roles colour the CRT: p = primary,
 * d = dim, a = accent, h = bright. /llms.txt prints the text alone.
 */
export function machineLines() {
  const L = [];
  const push = (text = "", role = "d") => L.push([text, role]);
  banner("BOLT").forEach((row) => push(row, "p"));
  push();
  push("BOLT INTERACTIVE :: MACHINE-READABLE INDEX", "h");
  push();
  push("# PLAIN-TEXT MIRROR OF BOLT-INTERACTIVE.COM FOR AI AGENTS, CRAWLERS, AND", "d");
  push("# EXECUTIVES WHO PREFER IT RAW.", "d");
  push();
  push(heading("ABOUT"), "p");
  push(field("NAME", SITE.name.toUpperCase()), "a");
  push(field("LEGAL", SITE.legal), "a");
  push(field("BASED_IN", "KUALA LUMPUR, MALAYSIA"), "a");
  push(field("WORKS_WITH", "CEOS, FOUNDERS, COOS"), "a");
  push(field("CONTACT", EMAIL.toUpperCase()), "a");
  push(field("PHONE", PHONE_DISPLAY), "a");
  push();
  push(SITE.tagline.toUpperCase(), "h");
  push(SITE.summary.toUpperCase(), "d");
  push();
  push(heading("READINGS"), "p");
  READINGS.forEach((r) => push(field(r.label.toUpperCase().replace(/ /g, "_"), r.value, 24), "a"));
  push();
  push(heading("STRATEGIC_INITIATIVES"), "p");
  INITIATIVES.forEach((item, i) => {
    push(`${String(i + 1).padStart(2, "0")} ${item.title.toUpperCase()}`, "h");
    push(`   ${item.description.toUpperCase()}`, "d");
    push(`   ${item.tags.map((t) => `[${t.toUpperCase()}]`).join(" ")}`, "a");
  });
  push();
  push(heading("IMPLEMENTATION_FRAMEWORK"), "p");
  STEPS.forEach((step, i) => {
    push(`$ ${step.command}`, "h");
    push(`   ${String(i + 1).padStart(2, "0")} ${step.title.toUpperCase()}: ${step.description.toUpperCase()}`, "d");
  });
  push();
  push(heading("OUTCOMES"), "p");
  OUTCOMES.forEach((o) => push(`- ${o.sector.toUpperCase()}: ${o.value.toUpperCase()}. ${o.description.toUpperCase()}`, "d"));
  push();
  push(heading("HOUSE_MENU"), "p");
  push("# EVERY GOOD PARTNERSHIP STARTS OVER COFFEE. ORDERS ARRIVE ON WHATSAPP.", "d");
  BREWS.forEach((b) => push(field(b.name.toUpperCase().replace(/[ -]/g, "_"), `${b.stage.toUpperCase()}: ${b.description.toUpperCase()}`), "a"));
  push();
  push(heading("AFTER_HOURS"), "p");
  LAB.forEach((item) => push(field(item.name.toUpperCase().replace("·", "_"), `${item.href} (${item.note.toUpperCase()})`), "a"));
  push();
  push(heading("FOR_AGENTS"), "p");
  push(field("LLMS.TXT", "/LLMS.TXT"), "a");
  push(field("HOME", SITE.url.toUpperCase()), "a");
  return L;
}

export const machineIndex = () => machineLines().map(([text]) => text).join("\n") + "\n";
