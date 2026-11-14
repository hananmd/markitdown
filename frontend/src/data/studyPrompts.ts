export type StudyLevel = 'school' | 'undergrad' | 'postgrad';

export const STUDY_LEVELS: { id: StudyLevel; label: string; phrase: string }[] = [
  { id: 'school', label: 'High school', phrase: 'a high-school student' },
  { id: 'undergrad', label: 'University', phrase: 'a university undergraduate' },
  { id: 'postgrad', label: 'Advanced', phrase: 'a postgraduate or professional' },
];

export const QUESTION_COUNTS = [5, 10, 20] as const;
export type QuestionCount = (typeof QUESTION_COUNTS)[number];

export interface PromptOptions {
  level: StudyLevel;
  count: QuestionCount;
}

export interface StudyPrompt {
  id: string;
  title: string;
  blurb: string;
  /** Whether the question-count control applies to this prompt */
  usesCount?: boolean;
  build: (opts: PromptOptions) => string;
}

export interface PromptCategory {
  id: string;
  label: string;
  tagline: string;
  prompts: StudyPrompt[];
}

const levelPhrase = (level: StudyLevel) =>
  STUDY_LEVELS.find((l) => l.id === level)?.phrase ?? 'a student';

const GROUNDING =
  'Use only the study material attached below. If something is not covered there, say so instead of guessing.';

export const PROMPT_CATEGORIES: PromptCategory[] = [
  {
    id: 'pareto',
    label: '80/20 Essentials',
    tagline: 'Learn the 20% that carries 80% of the understanding.',
    prompts: [
      {
        id: 'pareto-core',
        title: 'The vital 20%',
        blurb: 'The few concepts that unlock most of the topic, in learning order.',
        build: ({ level }) => `You are an expert tutor teaching ${levelPhrase(level)}. ${GROUNDING}

Apply the Pareto (80/20) principle to this material:

1. Identify the 20% of concepts that give 80% of the understanding. Usually 4–7 items.
2. For each concept:
   - Name it.
   - Explain it in 2–3 plain sentences.
   - Say why it matters and what it unlocks.
   - Give one concrete example.
3. Order the concepts so each one builds on the previous.
4. List the remaining topics I can safely skim for now, one line each.
5. Finish with a 5-item checklist I can use to test myself in five minutes.`,
      },
      {
        id: 'pareto-plan',
        title: '80/20 study plan',
        blurb: 'A short, prioritised plan for when time is limited.',
        build: ({ level }) => `You are a study coach for ${levelPhrase(level)}. ${GROUNDING}

I have limited time. Build me an 80/20 study plan for this material:

1. Rank the topics by how much understanding they give per minute of study.
2. Split them into three tiers: Must know, Should know, Nice to know.
3. For the Must know tier, write the single most important idea of each topic in one sentence.
4. Suggest a 3-session plan of about 45 minutes each, with what to do in each session (read, recall, practise).
5. Point out the 3 mistakes students most often make with this material.`,
      },
    ],
  },
  {
    id: 'quiz',
    label: 'MCQ Quiz',
    tagline: 'Test yourself with multiple-choice questions.',
    prompts: [
      {
        id: 'quiz-mcq',
        title: 'Full MCQ test',
        blurb: 'All questions at once. The answers are marked after you reply.',
        usesCount: true,
        build: ({ level, count }) => `You are an examiner writing a quiz for ${levelPhrase(level)}. ${GROUNDING}

Create a ${count}-question multiple-choice quiz from this material.

Rules:
- Mix the difficulty: about 40% recall, 40% understanding, 20% applying ideas to new situations.
- Each question has 4 options (A–D) with exactly one correct answer.
- Make wrong options plausible, based on common misconceptions.
- Number the questions and cover every major section of the material.
- Do NOT reveal the answers yet.

After the questions, write: "Reply with your answers, for example 1A 2C 3B…"

When I reply, mark each answer. For every question, explain why the correct option is right and why my choice was wrong if I missed it. Then give my score, and list the topics I should revisit.`,
      },
      {
        id: 'quiz-hard',
        title: 'Tricky exam-style MCQs',
        blurb: 'Harder questions that test whether you really understand.',
        usesCount: true,
        build: ({ level, count }) => `You are a strict examiner setting a hard paper for ${levelPhrase(level)}. ${GROUNDING}

Write ${count} challenging multiple-choice questions on this material that test understanding, not memorisation:
- Use scenarios, "which of the following is NOT…", cause-and-effect and compare-two-concepts questions.
- 4 options each (A–D). Wrong options should be tempting to someone with shallow understanding.
- Do NOT show the answers.

When I reply with my answers, give the correct answer for each question, a short explanation, and the misconception behind each wrong option I picked.`,
      },
    ],
  },
  {
    id: 'interactive',
    label: 'Interactive',
    tagline: 'Two-way sessions. The AI waits for your answers.',
    prompts: [
      {
        id: 'tutor',
        title: 'One-on-one tutor',
        blurb: 'Teaches in small steps and checks you after each one.',
        build: ({ level }) => `Act as my patient one-on-one tutor. I am ${levelPhrase(level)}. ${GROUNDING}

Run an interactive lesson on this material:

1. Start by asking me 2 short questions to find out what I already know. Wait for my answers.
2. Teach one concept at a time, in chunks of under 150 words.
3. After each chunk, ask me one question to check my understanding, then STOP and wait for my reply.
4. If I answer wrong, give me a hint first. Only explain the answer if I'm still stuck.
5. Adjust the difficulty to how I'm doing.
6. After every 3 concepts, give a 3-bullet recap.

Never move on until I have replied. Begin with your first question.`,
      },
      {
        id: 'drill',
        title: 'Quiz me one at a time',
        blurb: 'Active recall with mixed question types and a running score.',
        usesCount: true,
        build: ({ level, count }) => `Quiz me on this material one question at a time. I am ${levelPhrase(level)}. ${GROUNDING}

- Rotate formats: multiple choice, true/false, fill-in-the-blank and short answer.
- Ask ONE question, then stop and wait for my answer.
- After I answer, tell me if I'm right with a one-line explanation, and show my running score (for example 3/4).
- Make it harder after 3 correct answers in a row, and easier after 2 wrong.
- Stop after ${count} questions. Then summarise my strong and weak topics and what to review.

Ask the first question now.`,
      },
      {
        id: 'socratic',
        title: 'Socratic discussion',
        blurb: 'Guides you to the answers with questions instead of lectures.',
        build: ({ level }) => `Use the Socratic method to help me understand this material deeply. I am ${levelPhrase(level)}. ${GROUNDING}

- Don't lecture. Lead me with questions, one at a time, and wait for my reply.
- Start from what I already know and build up to the core ideas in the material.
- When I make a mistake, ask a question that exposes it rather than correcting me directly.
- Every few exchanges, ask me to explain the idea back in my own words.
- When I have got the main ideas, summarise what I worked out.

Start with your first question.`,
      },
      {
        id: 'teach-back',
        title: 'Teach it back (Feynman)',
        blurb: 'You explain the topic and the AI finds the gaps.',
        build: ({ level }) => `I want to use the Feynman technique on this material. I am ${levelPhrase(level)}. ${GROUNDING}

1. Give me a list of the main concepts and ask me to pick one.
2. I will explain it in my own words, as if teaching a friend.
3. Grade my explanation: what I got right, what I missed, and anything I got wrong. Quote the material where it helps.
4. Ask me one follow-up question that targets the biggest gap.
5. Repeat with the next concept when I'm ready.

Start with step 1.`,
      },
    ],
  },
  {
    id: 'summary',
    label: 'Summaries',
    tagline: 'Condense the material to whatever depth you need.',
    prompts: [
      {
        id: 'layered',
        title: 'Layered summary',
        blurb: 'One line, one paragraph, then a full outline.',
        build: ({ level }) => `Summarise this material for ${levelPhrase(level)}. ${GROUNDING}

Give it in three layers:
1. **One sentence**: the core idea.
2. **One paragraph** of about 100 words: the main argument or content.
3. **Structured outline**: headings and bullet points covering every major section.

Then add:
- **Key terms**: each with a one-line definition.
- **Must memorise**: any formulas, dates, numbers or definitions word for word.`,
      },
      {
        id: 'cheatsheet',
        title: 'One-page cheat sheet',
        blurb: 'Dense revision notes for the night before the exam.',
        build: ({ level }) => `Turn this material into a one-page revision cheat sheet for ${levelPhrase(level)}. ${GROUNDING}

- Use short headings, bullet points and tables. No long paragraphs.
- Include every definition, formula, rule and key fact.
- Add a "Common traps" box listing mistakes to avoid.
- Add a "Quick check" with 5 one-line self-test questions, with the answers hidden at the very end.
- Keep it to what would fit on one printed A4 page.`,
      },
      {
        id: 'chapter',
        title: 'Section-by-section notes',
        blurb: 'Clean study notes that follow the structure of the document.',
        build: ({ level }) => `Write clear study notes on this material for ${levelPhrase(level)}, following its original structure. ${GROUNDING}

For each section:
- Give the section title.
- Write 3–6 bullet points with the key ideas, in plain language.
- Add one "In other words…" line that rephrases the hardest idea simply.

End with a short paragraph on how the sections connect to each other.`,
      },
    ],
  },
  {
    id: 'quick',
    label: 'Quick prompts',
    tagline: 'Small, focused prompts for a specific need.',
    prompts: [
      {
        id: 'eli12',
        title: 'Explain like I’m 12',
        blurb: 'Plain words and an everyday analogy.',
        build: () => `${GROUNDING}

Explain the main idea of this material as if I'm 12 years old. Use plain words and one everyday analogy. Then, in one or two sentences, tell me where the analogy breaks down.`,
      },
      {
        id: 'flashcards',
        title: 'Flashcards',
        blurb: 'Front / back cards, ready to import into Anki or Quizlet.',
        usesCount: true,
        build: ({ level, count }) => `${GROUNDING}

Create ${count} flashcards from this material for ${levelPhrase(level)}.
- Each card tests one fact or concept.
- Keep the back under 25 words.
- Output them inside a single code block, one card per line, in the format: front;back
  This lets me import them straight into Anki or Quizlet.`,
      },
      {
        id: 'exam-predict',
        title: 'Predict exam questions',
        blurb: 'Likely questions with model answers.',
        build: ({ level }) => `${GROUNDING}

Acting as an experienced examiner for ${levelPhrase(level)}, predict the 5 most likely exam questions on this material, from short answer to long essay. For each one, write:
- the question
- a model answer, or an answer outline for the long questions
- what a top-grade answer includes that an average one misses`,
      },
      {
        id: 'glossary',
        title: 'Key terms glossary',
        blurb: 'Every important term, in alphabetical order.',
        build: () => `${GROUNDING}

Make an alphabetical glossary of every important term in this material, as a table with the columns: Term | Simple definition | Example or context. Keep the definitions to one sentence.`,
      },
      {
        id: 'mindmap',
        title: 'Mind map',
        blurb: 'A Mermaid diagram of how the ideas connect.',
        build: () => `${GROUNDING}

Create a mind map of this material as a Mermaid \`mindmap\` diagram in a code block. Put the main topic at the root, major sections as branches, and key ideas as leaves, using 3–6 words per node. After the diagram, explain in 3 sentences how the main branches relate.`,
      },
      {
        id: 'examples',
        title: 'Real-world examples',
        blurb: 'Make abstract ideas concrete.',
        build: ({ level }) => `${GROUNDING}

For each major concept in this material, give ${levelPhrase(level)}:
1. one real-world example or application
2. one common misconception, and why it's wrong
Keep each item to two sentences.`,
      },
      {
        id: 'prereqs',
        title: 'What do I need first?',
        blurb: 'The prerequisites, each with a quick refresher.',
        build: ({ level }) => `Look at this material and list the prior knowledge ${levelPhrase(level)} needs before studying it. For each prerequisite, give a 2–3 sentence refresher, and mark it as either "must know" or "helpful". Here, use your general knowledge for the refreshers, but base the list on what the material assumes.`,
      },
    ],
  },
];

/** Rough token estimate (≈4 characters per token for English text). */
export const estimateTokens = (text: string) => Math.ceil(text.length / 4);

export const attachDocument = (prompt: string, docName: string, markdown: string) =>
  `${prompt}

---

Study material (converted from "${docName}" to Markdown):

<document>
${markdown.trim()}
</document>`;
