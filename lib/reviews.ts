// Spaced-repetition intervals, in days. Each completed review moves a
// document to the next stage: 1 → 3 → 7 → 14 → 30 → 60 days.
export const REVIEW_INTERVALS_DAYS = [1, 3, 7, 14, 30, 60];

export type Review = {
  id: string;
  subject_id: string;
  document_id: string;
  stage: number;
  next_review_at: string;
  last_reviewed_at: string | null;
  subjects?: { name: string; color: string } | null;
  documents?: { file_name: string } | null;
};

export function nextStage(stage: number): number {
  return Math.min(stage + 1, REVIEW_INTERVALS_DAYS.length - 1);
}

export function nextReviewDate(stage: number): Date {
  const days = REVIEW_INTERVALS_DAYS[nextStage(stage)];
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export function overdueLabel(nextReviewAt: string): string {
  const days = Math.floor(
    (Date.now() - new Date(nextReviewAt).getTime()) / (24 * 60 * 60 * 1000)
  );
  if (days <= 0) return "due today";
  if (days === 1) return "due since yesterday";
  return `due ${days} days ago`;
}
