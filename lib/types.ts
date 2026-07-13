export type Subject = {
  id: string;
  user_id: string;
  name: string;
  color: string;
  created_at: string;
};

export type StudyDocument = {
  id: string;
  subject_id: string;
  file_name: string;
  storage_path: string;
  created_at: string;
};

export type Note = {
  id: string;
  document_id: string;
  subject_id: string;
  content: string;
  created_at: string;
};

export type Deck = {
  id: string;
  subject_id: string;
  document_id: string | null;
  title: string;
  created_at: string;
};

export type Flashcard = {
  id: string;
  deck_id: string;
  front: string;
  back: string;
  position: number;
};

export type Quiz = {
  id: string;
  subject_id: string;
  document_id: string | null;
  title: string;
  created_at: string;
};

export type QuizQuestion = {
  id: string;
  quiz_id: string;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string | null;
  position: number;
};

export type ChatMessage = {
  id: string;
  subject_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export const SUBJECT_COLORS: Record<
  string,
  { chip: string; gradient: string }
> = {
  indigo: {
    chip: "bg-indigo-100 text-indigo-700",
    gradient: "from-indigo-500 to-violet-500",
  },
  violet: {
    chip: "bg-violet-100 text-violet-700",
    gradient: "from-violet-500 to-fuchsia-500",
  },
  sky: {
    chip: "bg-sky-100 text-sky-700",
    gradient: "from-sky-500 to-indigo-500",
  },
  emerald: {
    chip: "bg-emerald-100 text-emerald-700",
    gradient: "from-emerald-500 to-teal-500",
  },
  amber: {
    chip: "bg-amber-100 text-amber-700",
    gradient: "from-amber-500 to-orange-500",
  },
  rose: {
    chip: "bg-rose-100 text-rose-700",
    gradient: "from-rose-500 to-pink-500",
  },
};

export const COLOR_KEYS = Object.keys(SUBJECT_COLORS);
