import { QUIZ_QUESTIONS } from "./personaScoring";
import { QuizAnswers } from "./types";

/** Quiz answers kept for the tab session, so a reload mid-quiz resumes and the landing teaser can pre-answer question 1. */
export const ONBOARDING_DRAFT_KEY = "quantniti_onboarding_draft";

export function loadDraft(): QuizAnswers {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(ONBOARDING_DRAFT_KEY) ?? "null");
    const answers: QuizAnswers = {};
    for (const q of QUIZ_QUESTIONS) {
      const id = parsed?.[q.id];
      if (q.options.some((o) => o.id === id)) answers[q.id] = id;
    }
    return answers;
  } catch {
    return {};
  }
}

export function saveDraft(answers: QuizAnswers): void {
  try {
    window.sessionStorage.setItem(ONBOARDING_DRAFT_KEY, JSON.stringify(answers));
  } catch {
    // Storage unavailable: the quiz still works, it just cannot resume
  }
}

export function clearDraft(): void {
  try {
    window.sessionStorage.removeItem(ONBOARDING_DRAFT_KEY);
  } catch {
    // nothing to clear
  }
}

/** Index of the first unanswered question, or QUIZ_QUESTIONS.length when all are answered (the result screen). */
export function firstOpenQuestion(answers: QuizAnswers): number {
  const i = QUIZ_QUESTIONS.findIndex((q) => !answers[q.id]);
  return i === -1 ? QUIZ_QUESTIONS.length : i;
}
