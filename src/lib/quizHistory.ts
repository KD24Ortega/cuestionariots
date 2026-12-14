import { classicToAnyQuestion, type Pregunta } from "./questions";
import {
  ALL_LABELS,
  type AnyQuestion,
  type ClassicLabel,
  type HistoryStateV3,
  type Label,
  type MatchPair,
  type QuestionAnswer,
  type QuizAttempt,
  type QuizSource
} from "./quizTypes";

const HISTORY_KEY = "quizpwa.history";
const MAX_ATTEMPTS = 20;

export function createId(prefix: string): string {
  const cryptoObj = globalThis.crypto;
  const raw =
    cryptoObj && "randomUUID" in cryptoObj
      ? cryptoObj.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}_${raw}`;
}

export function hashStringDjb2(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash) ^ input.charCodeAt(i);
  }
  return (hash >>> 0).toString(16);
}

function isClassicLabel(x: unknown): x is ClassicLabel {
  return x === "A" || x === "B" || x === "C" || x === "D";
}

function isLabel(x: unknown): x is Label {
  return typeof x === "string" && (ALL_LABELS as readonly string[]).includes(x);
}

function isLegacyPregunta(x: unknown): x is Pregunta {
  if (!x || typeof x !== "object") return false;
  const obj = x as Record<string, unknown>;
  if (typeof obj.enunciado !== "string") return false;
  if (!Array.isArray(obj.opciones) || obj.opciones.length !== 4) return false;
  if (!obj.opciones.every((o) => typeof o === "string")) return false;
  if (!isClassicLabel(obj.respuestaCorrecta)) return false;
  return true;
}

function isLegacyAnswer(x: unknown): x is { selected: ClassicLabel | null; correct: ClassicLabel } {
  if (!x || typeof x !== "object") return false;
  const obj = x as Record<string, unknown>;
  const selectedOk = obj.selected === null || isClassicLabel(obj.selected);
  return selectedOk && isClassicLabel(obj.correct);
}

function isMatchPair(x: unknown): x is MatchPair {
  if (!x || typeof x !== "object") return false;
  const obj = x as Record<string, unknown>;
  return typeof obj.prompt === "string" && typeof obj.answer === "string";
}

function isAnyQuestion(x: unknown): x is AnyQuestion {
  if (!x || typeof x !== "object") return false;
  const obj = x as Record<string, unknown>;
  if (typeof obj.enunciado !== "string") return false;
  if (typeof obj.points !== "number" || !Number.isFinite(obj.points)) return false;

  if (obj.kind === "mcq") {
    return (
      Array.isArray(obj.opciones) &&
      obj.opciones.length >= 2 &&
      obj.opciones.every((o) => typeof o === "string") &&
      isLabel(obj.respuestaCorrecta)
    );
  }

  if (obj.kind === "multi") {
    return (
      Array.isArray(obj.opciones) &&
      obj.opciones.length >= 2 &&
      obj.opciones.every((o) => typeof o === "string") &&
      Array.isArray(obj.respuestasCorrectas) &&
      obj.respuestasCorrectas.length >= 1 &&
      obj.respuestasCorrectas.every(isLabel)
    );
  }

  if (obj.kind === "short") {
    return (
      Array.isArray(obj.acceptedAnswers) &&
      obj.acceptedAnswers.length >= 1 &&
      obj.acceptedAnswers.every((a) => typeof a === "string")
    );
  }

  if (obj.kind === "match") {
    return Array.isArray(obj.pairs) && obj.pairs.length >= 1 && obj.pairs.every(isMatchPair);
  }

  return false;
}

function isQuestionAnswer(x: unknown): x is QuestionAnswer {
  if (!x || typeof x !== "object") return false;
  const obj = x as Record<string, unknown>;
  if (obj.kind === "mcq") {
    const selectedOk = obj.selected === null || isLabel(obj.selected);
    return selectedOk && isLabel(obj.correct);
  }
  if (obj.kind === "multi") {
    return (
      Array.isArray(obj.selected) &&
      obj.selected.every(isLabel) &&
      Array.isArray(obj.correct) &&
      obj.correct.every(isLabel)
    );
  }
  if (obj.kind === "short") {
    return typeof obj.response === "string" && typeof obj.isCorrect === "boolean";
  }
  if (obj.kind === "match") {
    return (
      Array.isArray(obj.selections) &&
      obj.selections.every((s) => s === null || typeof s === "string")
    );
  }
  return false;
}

function isQuizSourceV3(x: unknown): x is QuizSource<AnyQuestion> {
  if (!x || typeof x !== "object") return false;
  const obj = x as Record<string, unknown>;
  if (typeof obj.id !== "string") return false;
  if (typeof obj.fileName !== "string") return false;
  if (typeof obj.createdAt !== "number") return false;
  if (!Array.isArray(obj.preguntas) || !obj.preguntas.every(isAnyQuestion)) return false;
  return true;
}

function isQuizAttemptV3(x: unknown): x is QuizAttempt<AnyQuestion> {
  if (!x || typeof x !== "object") return false;
  const obj = x as Record<string, unknown>;
  if (typeof obj.id !== "string") return false;
  if (typeof obj.createdAt !== "number") return false;
  if (typeof obj.fileName !== "string") return false;
  if (typeof obj.sourceId !== "string") return false;
  if (obj.profile !== "classic" && obj.profile !== "advanced") return false;
  if (obj.mode !== "all" && obj.mode !== "20" && obj.mode !== "custom") return false;
  if (!Array.isArray(obj.preguntas) || !obj.preguntas.every(isAnyQuestion)) return false;
  if (!Array.isArray(obj.answers) || !obj.answers.every(isQuestionAnswer)) return false;
  return true;
}

function migrateLegacyState(
  sourcesRaw: Record<string, unknown>,
  attemptsRaw: unknown[]
): HistoryStateV3<AnyQuestion> {
  const sources: Record<string, QuizSource<AnyQuestion>> = {};
  for (const [key, value] of Object.entries(sourcesRaw)) {
    if (!value || typeof value !== "object") continue;
    const obj = value as Record<string, unknown>;
    if (
      typeof obj.id === "string" &&
      typeof obj.fileName === "string" &&
      typeof obj.createdAt === "number" &&
      Array.isArray(obj.preguntas) &&
      obj.preguntas.every(isLegacyPregunta)
    ) {
      sources[key] = {
        id: obj.id,
        fileName: obj.fileName,
        createdAt: obj.createdAt,
        preguntas: obj.preguntas.map(classicToAnyQuestion)
      };
    }
  }

  const attempts: Array<QuizAttempt<AnyQuestion>> = [];
  for (const rawAtt of attemptsRaw) {
    if (!rawAtt || typeof rawAtt !== "object") continue;
    const obj = rawAtt as Record<string, unknown>;
    if (
      typeof obj.id === "string" &&
      typeof obj.createdAt === "number" &&
      typeof obj.fileName === "string" &&
      typeof obj.sourceId === "string" &&
      (obj.mode === "all" || obj.mode === "20") &&
      Array.isArray(obj.preguntas) &&
      obj.preguntas.every(isLegacyPregunta) &&
      Array.isArray(obj.answers) &&
      obj.answers.every(isLegacyAnswer)
    ) {
      attempts.push({
        id: obj.id,
        createdAt: obj.createdAt,
        fileName: obj.fileName,
        sourceId: obj.sourceId,
        profile: "classic",
        mode: obj.mode,
        preguntas: obj.preguntas.map(classicToAnyQuestion),
        answers: obj.answers.map((a) => ({
          kind: "mcq",
          selected: a.selected,
          correct: a.correct
        }))
      });
    }
  }

  return { v: 3, sources, attempts: attempts.slice(0, MAX_ATTEMPTS) };
}

export function loadHistoryState(): HistoryStateV3<AnyQuestion> {
  const empty: HistoryStateV3<AnyQuestion> = { v: 3, sources: {}, attempts: [] };
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object") return empty;
    const obj = parsed as Record<string, unknown>;

    const sourcesRaw = obj.sources;
    const attemptsRaw = obj.attempts;
    if (!sourcesRaw || typeof sourcesRaw !== "object" || !Array.isArray(attemptsRaw)) {
      return empty;
    }

    if (obj.v === 1 || obj.v === 2) {
      const migrated = migrateLegacyState(sourcesRaw as Record<string, unknown>, attemptsRaw);
      saveHistoryState(migrated);
      return migrated;
    }

    if (obj.v !== 3) return empty;

    const sources: Record<string, QuizSource<AnyQuestion>> = {};
    for (const [key, value] of Object.entries(sourcesRaw as Record<string, unknown>)) {
      if (isQuizSourceV3(value)) sources[key] = value;
    }

    const attempts = (attemptsRaw as unknown[]).filter(isQuizAttemptV3).slice(0, MAX_ATTEMPTS);
    return { v: 3, sources, attempts };
  } catch {
    return empty;
  }
}

export function saveHistoryState(state: HistoryStateV3<AnyQuestion>) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(state));
  } catch {
    // ignore quota / private mode
  }
}

export function pushAttempt(
  prev: HistoryStateV3<AnyQuestion>,
  attempt: QuizAttempt<AnyQuestion>
): HistoryStateV3<AnyQuestion> {
  return {
    v: 3,
    sources: prev.sources,
    attempts: [attempt, ...prev.attempts].slice(0, MAX_ATTEMPTS)
  };
}

export function deleteAttempt(prev: HistoryStateV3<AnyQuestion>, attemptId: string): HistoryStateV3<AnyQuestion> {
  return {
    v: 3,
    sources: prev.sources,
    attempts: prev.attempts.filter((a) => a.id !== attemptId)
  };
}

export function deleteSource(prev: HistoryStateV3<AnyQuestion>, sourceId: string): HistoryStateV3<AnyQuestion> {
  const nextSources = { ...prev.sources };
  delete nextSources[sourceId];
  return {
    v: 3,
    sources: nextSources,
    attempts: prev.attempts
  };
}

export function toggleShortManualOverride(
  prev: HistoryStateV3<AnyQuestion>,
  attemptId: string,
  questionIdx: number,
  nextValid: boolean
): HistoryStateV3<AnyQuestion> {
  return {
    v: 3,
    sources: prev.sources,
    attempts: prev.attempts.map((att) => {
      if (att.id !== attemptId) return att;
      const nextAnswers = att.answers.map((ans, idx) => {
        if (idx !== questionIdx || ans.kind !== "short") return ans;
        return { ...ans, manualOverride: nextValid };
      });
      return { ...att, answers: nextAnswers };
    })
  };
}
