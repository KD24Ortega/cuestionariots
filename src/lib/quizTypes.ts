export type EvaluationProfile = "classic" | "advanced";
export type Mode = "all" | "20" | "custom";
export type RevealMode = "instant" | "final";
export type Screen = "menu" | "setup" | "quiz" | "result" | "history" | "review" | "exit";
export type ClassicLabel = "A" | "B" | "C" | "D";
export type Label = "A" | "B" | "C" | "D" | "E" | "F";
export type Theme = "light" | "dark";

export const ALL_LABELS: readonly Label[] = ["A", "B", "C", "D", "E", "F"] as const;
export const CLASSIC_LABELS: readonly ClassicLabel[] = ["A", "B", "C", "D"] as const;

export type QuestionKind = "mcq" | "multi" | "short" | "match";

export type Choice = {
  label: Label;
  text: string;
  originalLabel: Label;
};

export type MatchPair = {
  prompt: string;
  answer: string;
};

export type McqQuestion = {
  kind: "mcq";
  enunciado: string;
  opciones: string[];
  respuestaCorrecta: Label;
  points: number;
  explanation?: string;
};

export type MultiQuestion = {
  kind: "multi";
  enunciado: string;
  opciones: string[];
  respuestasCorrectas: Label[];
  partialCredit?: boolean;
  points: number;
  explanation?: string;
};

export type ShortQuestion = {
  kind: "short";
  enunciado: string;
  acceptedAnswers: string[];
  multiline?: boolean;
  caseSensitive?: boolean;
  normalizeWhitespace?: boolean;
  placeholder?: string;
  points: number;
  explanation?: string;
};

export type MatchQuestion = {
  kind: "match";
  enunciado: string;
  pairs: MatchPair[];
  distractors?: string[];
  points: number;
  explanation?: string;
};

export type AnyQuestion = McqQuestion | MultiQuestion | ShortQuestion | MatchQuestion;

export type Feedback =
  | {
      kind: "mcq";
      selectedShown: Label;
      selectedText: string;
      correctShown: Label;
      correctText: string;
      isCorrect: boolean;
      earnedPoints: number;
      maxPoints: number;
      explanation?: string;
    }
  | {
      kind: "multi";
      selectedShown: Label[];
      correctShown: Label[];
      correctTexts: string[];
      isFullCorrect: boolean;
      isPartial: boolean;
      earnedPoints: number;
      maxPoints: number;
      explanation?: string;
    }
  | {
      kind: "short";
      response: string;
      acceptedAnswers: string[];
      isCorrect: boolean;
      earnedPoints: number;
      maxPoints: number;
      explanation?: string;
    }
  | {
      kind: "match";
      pairResults: Array<{
        prompt: string;
        selected: string | null;
        expected: string;
        isCorrect: boolean;
      }>;
      correctPairs: number;
      totalPairs: number;
      earnedPoints: number;
      maxPoints: number;
      explanation?: string;
    };

export type QuestionAnswer =
  | {
      kind: "mcq";
      selected: Label | null;
      correct: Label;
    }
  | {
      kind: "multi";
      selected: Label[];
      correct: Label[];
    }
  | {
      kind: "short";
      response: string;
      isCorrect: boolean;
      manualOverride?: boolean;
    }
  | {
      kind: "match";
      selections: Array<string | null>;
    };

export type QuizSource<Q = AnyQuestion> = {
  id: string;
  fileName: string;
  createdAt: number;
  preguntas: Q[];
  title?: string;
  suggestedTimeLimitMinutes?: number;
};

export type QuizAttempt<Q = AnyQuestion> = {
  id: string;
  createdAt: number;
  fileName: string;
  sourceId: string;
  profile: EvaluationProfile;
  mode: Mode;
  preguntas: Q[];
  answers: QuestionAnswer[];
  timeLimitMinutes?: number;
  elapsedSeconds?: number;
};

export type HistoryStateV3<Q = AnyQuestion> = {
  v: 3;
  sources: Record<string, QuizSource<Q>>;
  attempts: Array<QuizAttempt<Q>>;
};

export type ParseEvaluationResult = {
  questions: AnyQuestion[];
  title?: string;
  suggestedTimeLimitMinutes?: number;
  warnings: string[];
};
