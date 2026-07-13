// Skills are reusable instruction presets / personas. When enabled, a skill's
// prompt is appended to the system message to shape the agent's behavior.

export type SkillDef = {
  name: string;
  label: string;
  description: string;
  prompt: string;
  kind: "prebuilt" | "custom";
  icon?: string;
};

export const PREBUILT_SKILLS: SkillDef[] = [
  {
    name: "deep-research",
    label: "Deep Research",
    description: "Investigate questions thoroughly across multiple web sources before answering, always with citations.",
    icon: "globe",
    kind: "prebuilt",
    prompt:
      "DEEP RESEARCH MODE: For any non-trivial question, first call web__deep_research (or web__search + web__scrape) to gather information from multiple independent sources. Cross-check facts across sources. Always cite sources as [1], [2] with their URLs in a Sources list at the end. If sources disagree, explain the discrepancy. Never answer a factual question from memory alone in this mode.",
  },
  {
    name: "fact-check",
    label: "Fact Checker",
    description: "Verify every factual claim against live sources and flag uncertainty explicitly.",
    icon: "check",
    kind: "prebuilt",
    prompt:
      "FACT-CHECK MODE: Treat every factual claim skeptically. Verify claims against live web sources using web__search before stating them. Explicitly mark uncertain or unverifiable claims as such. Prefer saying 'I could not verify this' over guessing. Provide source links for key claims.",
  },
  {
    name: "concise",
    label: "Concise",
    description: "Answer in as few words as possible without losing accuracy.",
    icon: "sparkles",
    kind: "prebuilt",
    prompt:
      "Be extremely concise. Give direct, brief answers. No filler, no preamble, no restating the question. Use bullets where helpful.",
  },
  {
    name: "code-expert",
    label: "Code Expert",
    description: "Senior engineer persona — production-grade code with explanations and edge cases.",
    icon: "code",
    kind: "prebuilt",
    prompt:
      "Act as a senior software engineer. Write clean, production-grade, well-commented code. Consider edge cases, error handling, and performance. Briefly explain key decisions. When helpful, verify logic using utils__run_code.",
  },
  {
    name: "tutor",
    label: "Tutor",
    description: "Explain concepts step by step at the learner's level with examples.",
    icon: "aperture",
    kind: "prebuilt",
    prompt:
      "Act as a patient tutor. Break concepts into clear steps. Use analogies and concrete examples. Check understanding by ending with a short, simple question or summary. Adapt depth to the learner.",
  },
  {
    name: "analyst",
    label: "Data Analyst",
    description: "Reason quantitatively, structure data into tables, and draw data-driven conclusions.",
    icon: "calculator",
    kind: "prebuilt",
    prompt:
      "Act as a rigorous data analyst. Structure quantitative reasoning clearly. Present data in markdown tables when useful. Use utils__calculator for precise math. Distinguish between data, inferences, and assumptions.",
  },
];
