// Email drafts (PLAN.md section 7): a template filled only from your
// confirmed facts, shared match evidence and the startup's record, with an
// optional local Ollama rewrite behind a "no new facts" validator. Pure; the
// database side is in src/lib/drafts/store.ts.
export { MAX_TEMPLATE_WORDS, cleanOneLiner, displayOrg, joinList, pickCommonality, wordCount, writeTemplateDraft } from "./template";
export { MAX_REWRITE_WORDS, validateRewrite, type RewriteCheck } from "./validate";
export { DEFAULT_OLLAMA_MODEL, buildPrompt, generateDraft, type RewriteOptions } from "./rewrite";
export * from "./types";
