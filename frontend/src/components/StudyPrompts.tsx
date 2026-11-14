import { useState } from 'react';
import { Check, Copy, ArrowUpRight, Paperclip } from 'lucide-react';
import type { ConvertedDocument } from '../types';
import {
  PROMPT_CATEGORIES,
  STUDY_LEVELS,
  QUESTION_COUNTS,
  attachDocument,
  estimateTokens,
  type StudyLevel,
  type QuestionCount,
} from '../data/studyPrompts';

interface StudyPromptsProps {
  /** Converted documents available to attach */
  documents: ConvertedDocument[];
  /** Currently selected document in the workspace, used as the default attachment */
  preferredId: string | null;
  onNotify: (message: string) => void;
}

type CopiedState = 'with-doc' | 'prompt' | null;

const STEPS = [
  { n: '01', title: 'Convert your PDF', body: 'Drop it above. You get clean Markdown in seconds.' },
  { n: '02', title: 'Pick a prompt', body: 'Summaries, quizzes, tutoring sessions and more.' },
  { n: '03', title: 'Paste into your AI', body: 'ChatGPT, Claude, or any chat assistant.' },
];

export const StudyPrompts = ({ documents, preferredId, onNotify }: StudyPromptsProps) => {
  const [categoryId, setCategoryId] = useState(PROMPT_CATEGORIES[0].id);
  const [promptIds, setPromptIds] = useState<Record<string, string>>({});
  const [level, setLevel] = useState<StudyLevel>('undergrad');
  const [count, setCount] = useState<QuestionCount>(10);
  const [attachId, setAttachId] = useState<string | null>(null);
  const [copied, setCopied] = useState<CopiedState>(null);

  const category = PROMPT_CATEGORIES.find((c) => c.id === categoryId) ?? PROMPT_CATEGORIES[0];
  const prompt =
    category.prompts.find((p) => p.id === promptIds[category.id]) ?? category.prompts[0];
  const promptText = prompt.build({ level, count });

  // Attachment: explicit choice, else the selected document, else the first converted one
  const attached =
    documents.find((d) => d.id === attachId) ??
    documents.find((d) => d.id === preferredId) ??
    documents[0] ??
    null;
  const docTokens = attached?.markdownContent ? estimateTokens(attached.markdownContent) : 0;

  const copy = async (mode: Exclude<CopiedState, null>) => {
    const text =
      mode === 'with-doc' && attached?.markdownContent
        ? attachDocument(promptText, attached.name, attached.markdownContent)
        : promptText;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(mode);
      setTimeout(() => setCopied(null), 2000);
      onNotify(
        mode === 'with-doc'
          ? 'Prompt and document copied. Paste them into ChatGPT or Claude.'
          : 'Prompt copied. Attach your .md file when you paste it.'
      );
    } catch {
      onNotify('Could not access the clipboard. Select the text and copy it manually.');
    }
  };

  return (
    <section aria-labelledby="study-heading" className="pt-10 sm:pt-16">
      {/* Section intro */}
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12 items-end">
        <div className="lg:col-span-6">
          <p className="eyebrow">Study with AI</p>
          <h2
            id="study-heading"
            className="mt-3 font-serif text-3xl sm:text-[2.6rem] leading-[1.1] tracking-tight text-ink"
          >
            Ready-made prompts that turn notes into <em className="italic">understanding</em>.
          </h2>
          <p className="mt-4 text-[15px] leading-relaxed text-ink-soft max-w-xl">
            Uploading a PDF usually costs an AI model more tokens than the same content as plain
            Markdown. Convert first, then pair your notes with a prompt written for learning. That
            leaves more room for the conversation itself.
          </p>
        </div>

        <ol className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 border-t border-line">
          {STEPS.map((s) => (
            <li key={s.n} className="pt-4 pb-1 sm:pr-5">
              <span className="font-mono text-xs text-accent">{s.n}</span>
              <p className="mt-1.5 text-sm font-medium text-ink">{s.title}</p>
              <p className="mt-1 text-[13px] leading-snug text-ink-faint">{s.body}</p>
            </li>
          ))}
        </ol>
      </div>

      {/* Panel */}
      <div className="mt-10 rounded-xl border border-line bg-surface overflow-hidden">
        {/* Category tabs */}
        <div
          role="tablist"
          aria-label="Prompt categories"
          className="flex overflow-x-auto border-b border-line px-2 sm:px-4"
        >
          {PROMPT_CATEGORIES.map((c) => {
            const active = c.id === category.id;
            return (
              <button
                key={c.id}
                role="tab"
                aria-selected={active}
                onClick={() => setCategoryId(c.id)}
                className={`relative shrink-0 px-3 sm:px-4 py-3.5 text-sm transition-colors ${
                  active ? 'text-ink font-medium' : 'text-ink-faint hover:text-ink-soft'
                }`}
              >
                {c.label}
                {active && <span className="absolute inset-x-3 sm:inset-x-4 -bottom-px h-0.5 bg-accent" />}
              </button>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-12">
          {/* Prompt list */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-line p-3 sm:p-4">
            <p className="px-2 pb-3 text-[13px] text-ink-faint">{category.tagline}</p>
            <ul className="space-y-1">
              {category.prompts.map((p) => {
                const active = p.id === prompt.id;
                return (
                  <li key={p.id}>
                    <button
                      onClick={() => setPromptIds((prev) => ({ ...prev, [category.id]: p.id }))}
                      aria-pressed={active}
                      className={`w-full text-left rounded-lg px-3 py-2.5 transition-colors ${
                        active ? 'bg-sunken' : 'hover:bg-sunken/60'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                            active ? 'bg-accent' : 'bg-line-strong'
                          }`}
                        />
                        <span className={`text-sm ${active ? 'font-medium text-ink' : 'text-ink-soft'}`}>
                          {p.title}
                        </span>
                      </span>
                      <span className="block pl-3.5 mt-0.5 text-[12.5px] leading-snug text-ink-faint">
                        {p.blurb}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Prompt detail */}
          <div className="lg:col-span-8 flex flex-col min-w-0">
            {/* Options */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 sm:px-6 pt-5">
              <Segmented
                label="Level"
                value={level}
                options={STUDY_LEVELS.map((l) => ({ value: l.id, label: l.label }))}
                onChange={setLevel}
              />
              {prompt.usesCount && (
                <Segmented
                  label="Questions"
                  value={count}
                  options={QUESTION_COUNTS.map((n) => ({ value: n, label: String(n) }))}
                  onChange={setCount}
                />
              )}
            </div>

            {/* Prompt text */}
            <div className="px-4 sm:px-6 py-5 flex-1">
              <pre
                key={prompt.id}
                className="animate-fade-up h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-paper p-4 sm:p-5 font-mono text-[12.5px] leading-relaxed text-ink-soft select-text"
              >
                {promptText}
              </pre>
            </div>

            {/* Attachment + actions */}
            <div className="border-t border-line px-4 sm:px-6 py-4 flex flex-col xl:flex-row xl:items-center gap-4 justify-between">
              <div className="flex items-start gap-2.5 min-w-0 text-[13px]">
                <Paperclip className="w-4 h-4 mt-0.5 shrink-0 text-ink-faint" />
                {attached ? (
                  <div className="min-w-0">
                    {documents.length > 1 ? (
                      <select
                        value={attached.id}
                        onChange={(e) => setAttachId(e.target.value)}
                        aria-label="Document to attach"
                        className="max-w-full truncate bg-transparent text-ink font-medium focus:outline-none cursor-pointer"
                      >
                        {documents.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.markdownFilename || d.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-ink font-medium truncate block">
                        {attached.markdownFilename || attached.name}
                      </span>
                    )}
                    <span className="block text-ink-faint">
                      ≈ {docTokens.toLocaleString()} tokens of Markdown will be attached
                    </span>
                  </div>
                ) : (
                  <span className="text-ink-faint">
                    Convert a PDF above to attach it automatically, or copy the prompt and attach your
                    own .md file.
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={() => copy('prompt')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3.5 py-2 text-sm text-ink hover:bg-sunken transition-colors"
                >
                  {copied === 'prompt' ? <Check className="w-4 h-4 text-ok" /> : <Copy className="w-4 h-4" />}
                  {copied === 'prompt' ? 'Copied' : 'Copy prompt'}
                </button>
                <button
                  onClick={() => copy('with-doc')}
                  disabled={!attached}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3.5 py-2 text-sm font-medium text-paper hover:opacity-90 disabled:opacity-35 transition-opacity"
                >
                  {copied === 'with-doc' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied === 'with-doc' ? 'Copied' : 'Copy with document'}
                </button>
              </div>
            </div>

            <div className="px-4 sm:px-6 pb-4 -mt-1 flex items-center gap-4 text-[13px] text-ink-faint">
              <span>Then open</span>
              <a
                href="https://chatgpt.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-ink-soft hover:text-accent underline-offset-4 hover:underline"
              >
                ChatGPT <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <a
                href="https://claude.ai/new"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-ink-soft hover:text-accent underline-offset-4 hover:underline"
              >
                Claude <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

function Segmented<T extends string | number>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="eyebrow">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-line p-0.5">
        {options.map((o) => {
          const active = o.value === value;
          return (
            <button
              key={String(o.value)}
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.value)}
              className={`rounded-md px-2.5 py-1 text-[13px] transition-colors ${
                active ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink'
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
