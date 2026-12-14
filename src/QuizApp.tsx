import { useEffect, useMemo, useRef, useState } from "react";
import {
  computeAttemptSummary,
  computeQuestionScore,
  evaluateMatchAnswer,
  evaluateShortAnswer,
  isAdvancedQuestionSet,
  isAnswerFilled,
  parseEvaluationContent
} from "./lib/questions";
import { shuffleInPlace } from "./lib/shuffle";
import {
  createId,
  deleteAttempt,
  deleteSource,
  hashStringDjb2,
  loadHistoryState,
  pushAttempt,
  saveHistoryState,
  toggleShortManualOverride
} from "./lib/quizHistory";
import { pathToScreen, screenToPath } from "./lib/quizRouting";
import {
  ALL_LABELS,
  type AnyQuestion,
  type Choice,
  type EvaluationProfile,
  type Feedback,
  type HistoryStateV3,
  type Label,
  type Mode,
  type QuestionAnswer,
  type QuizAttempt,
  type QuizSource,
  type RevealMode,
  type Screen,
  type Theme
} from "./lib/quizTypes";
import { JSON_TEMPLATE } from "./lib/templates";
import { QuizHeader } from "./components/quiz/QuizHeader";
import { MenuScreen } from "./components/quiz/screens/MenuScreen";
import { ExitScreen } from "./components/quiz/screens/ExitScreen";
import { SetupScreen } from "./components/quiz/screens/SetupScreen";
import { HistoryScreen } from "./components/quiz/screens/HistoryScreen";
import { ReviewScreen } from "./components/quiz/screens/ReviewScreen";
import { EmptyQuizScreen } from "./components/quiz/screens/EmptyQuizScreen";
import { QuizScreen } from "./components/quiz/screens/QuizScreen";
import { ResultScreen } from "./components/quiz/screens/ResultScreen";

const THEME_KEY = "quizpwa.theme";

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function buildChoices(q: AnyQuestion): Choice[] | null {
  if (q.kind !== "mcq" && q.kind !== "multi") return null;
  const base: Choice[] = q.opciones.map((text, idx) => {
    const lab = ALL_LABELS[idx]!;
    return { label: lab, text, originalLabel: lab };
  });
  shuffleInPlace(base);
  return base.map((c, idx) => ({ ...c, label: ALL_LABELS[idx]! }));
}

function buildMatchOptions(q: AnyQuestion): string[] | null {
  if (q.kind !== "match") return null;
  const unique = Array.from(new Set([...q.pairs.map((p) => p.answer), ...(q.distractors ?? [])]));
  shuffleInPlace(unique);
  return unique;
}

function createInitialAnswer(q: AnyQuestion): QuestionAnswer {
  if (q.kind === "mcq") {
    return { kind: "mcq", selected: null, correct: q.respuestaCorrecta };
  }
  if (q.kind === "multi") {
    return { kind: "multi", selected: [], correct: q.respuestasCorrectas };
  }
  if (q.kind === "short") {
    return { kind: "short", response: "", isCorrect: false };
  }
  return { kind: "match", selections: new Array<string | null>(q.pairs.length).fill(null) };
}

export function QuizApp() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [profile, setProfile] = useState<EvaluationProfile>("classic");
  const [mode, setMode] = useState<Mode>("all");
  const [customCount, setCustomCount] = useState<number>(15);
  const [revealMode, setRevealMode] = useState<RevealMode>("instant");
  const [useTimer, setUseTimer] = useState<boolean>(false);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number>(30);
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(true);
  const [theme, setTheme] = useState<Theme>(() => getInitialTheme());
  const [fileName, setFileName] = useState<string | null>(null);
  const [hideSetupFilePicker, setHideSetupFilePicker] = useState(false);

  const [history, setHistory] = useState<HistoryStateV3<AnyQuestion>>(() => {
    if (typeof window === "undefined") return { v: 3, sources: {}, attempts: [] };
    return loadHistoryState();
  });
  const [currentSourceId, setCurrentSourceId] = useState<string | null>(null);
  const [reviewAttemptId, setReviewAttemptId] = useState<string | null>(null);
  const [lastAttemptId, setLastAttemptId] = useState<string | null>(null);

  const [loaded, setLoaded] = useState<AnyQuestion[]>([]);
  const [quiz, setQuiz] = useState<AnyQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [choiceSets, setChoiceSets] = useState<Array<Choice[] | null>>([]);
  const [matchOptionSets, setMatchOptionSets] = useState<Array<string[] | null>>([]);
  const [answers, setAnswers] = useState<QuestionAnswer[]>([]);
  const [flagged, setFlagged] = useState<boolean[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadWarnings, setLoadWarnings] = useState<string[]>([]);
  const [autoUpgradedNotice, setAutoUpgradedNotice] = useState<boolean>(false);

  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [lastElapsedSeconds, setLastElapsedSeconds] = useState<number | undefined>(undefined);
  const [timedOut, setTimedOut] = useState<boolean>(false);
  const quizStartedAtRef = useRef<number | null>(null);

  const [reviewOpen, setReviewOpen] = useState<number>(0);

  const total = quiz.length;
  const current = quiz[idx];

  const liveSummary = useMemo(() => computeAttemptSummary(quiz, answers), [quiz, answers]);

  const resetRun = () => {
    setQuiz([]);
    setIdx(0);
    setChoiceSets([]);
    setMatchOptionSets([]);
    setAnswers([]);
    setFlagged([]);
    setFeedback(null);
    setLastAttemptId(null);
    setRemainingSeconds(null);
    setLastElapsedSeconds(undefined);
    setTimedOut(false);
    quizStartedAtRef.current = null;
  };

  useEffect(() => {
    document.documentElement.setAttribute("data-bs-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const goTo = (next: Screen, opts?: { replace?: boolean }) => {
    const nextPath = screenToPath(next);
    if (opts?.replace) window.history.replaceState(null, "", nextPath);
    else window.history.pushState(null, "", nextPath);
    setScreen(next);
  };

  const tryCloseApp = () => {
    window.close();
    setTimeout(() => {
      if (!document.hidden) goTo("exit");
    }, 150);
  };

  const buildQuizList = (
    questions: AnyQuestion[],
    selectedMode: Mode,
    selectedCustomCount: number,
    shouldShuffle: boolean
  ): AnyQuestion[] => {
    const base = [...questions];
    if (shouldShuffle) shuffleInPlace(base);
    if (selectedMode === "20" && base.length > 20) {
      base.length = 20;
    } else if (selectedMode === "custom" && selectedCustomCount > 0 && base.length > selectedCustomCount) {
      base.length = selectedCustomCount;
    }
    return base;
  };

  const startQuizWith = (
    questions: AnyQuestion[],
    selectedMode: Mode,
    selectedCustomCount: number,
    selectedProfile: EvaluationProfile,
    shouldShuffle: boolean,
    timerEnabled: boolean,
    timerMinutes: number
  ) => {
    const base = buildQuizList(questions, selectedMode, selectedCustomCount, shouldShuffle);
    if (!base.length) return;
    setQuiz(base);
    setIdx(0);
    setFeedback(null);
    setLastAttemptId(null);
    setChoiceSets(base.map(buildChoices));
    setMatchOptionSets(base.map(buildMatchOptions));
    setAnswers(base.map(createInitialAnswer));
    setFlagged(new Array(base.length).fill(false));
    setTimedOut(false);
    setLastElapsedSeconds(undefined);
    quizStartedAtRef.current = Date.now();
    if (selectedProfile === "advanced" && timerEnabled && timerMinutes > 0) {
      setRemainingSeconds(timerMinutes * 60);
    } else {
      setRemainingSeconds(null);
    }
  };

  const loadContent = (raw: string, nextFileName: string, targetProfile?: EvaluationProfile) => {
    setLoadError(null);
    setLoadWarnings([]);
    setAutoUpgradedNotice(false);

    const parsed = parseEvaluationContent(raw, nextFileName);
    setLoaded(parsed.questions);
    setFileName(nextFileName);
    setLoadWarnings(parsed.warnings);
    resetRun();

    if (!parsed.questions.length) {
      setLoadError("No se encontraron preguntas válidas en el archivo.");
      setCurrentSourceId(null);
      return;
    }

    const activeProfile = targetProfile ?? profile;
    const needsAdvanced = isAdvancedQuestionSet(parsed.questions) || Boolean(parsed.suggestedTimeLimitMinutes);
    if (needsAdvanced && activeProfile === "classic") {
      setProfile("advanced");
      setAutoUpgradedNotice(true);
    } else if (targetProfile) {
      setProfile(targetProfile);
    }

    if (parsed.suggestedTimeLimitMinutes) {
      setTimeLimitMinutes(parsed.suggestedTimeLimitMinutes);
      setUseTimer(true);
    }

    const sourceId = `src_${hashStringDjb2(raw)}`;
    setCurrentSourceId(sourceId);
    setHistory((prev) => {
      const next: HistoryStateV3<AnyQuestion> = {
        v: 3,
        sources: { ...prev.sources },
        attempts: prev.attempts
      };
      if (!next.sources[sourceId]) {
        next.sources[sourceId] = {
          id: sourceId,
          fileName: nextFileName,
          createdAt: Date.now(),
          preguntas: parsed.questions,
          title: parsed.title,
          suggestedTimeLimitMinutes: parsed.suggestedTimeLimitMinutes
        };
      }
      saveHistoryState(next);
      return next;
    });
  };

  const loadFile = async (f: File) => {
    setHideSetupFilePicker(false);
    try {
      const txt = await f.text();
      loadContent(txt, f.name);
    } catch {
      setLoaded([]);
      setFileName(f.name);
      resetRun();
      setLoadError("No se pudo leer el archivo.");
      setLoadWarnings([]);
      setCurrentSourceId(null);
    }
  };

  const startQuiz = () => {
    if (!loaded.length) return;
    const shouldShuffle = profile === "classic" ? true : shuffleQuestions;
    startQuizWith(loaded, mode, customCount, profile, shouldShuffle, useTimer, timeLimitMinutes);
    goTo("quiz");
  };

  useEffect(() => {
    const sync = () => {
      const next = pathToScreen(window.location.pathname);
      setScreen(next);
      if (next === "review") {
        const params = new URLSearchParams(window.location.search);
        const attempt = params.get("attempt");
        setReviewAttemptId(attempt);
      } else {
        setReviewAttemptId(null);
      }
    };

    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const completeQuizAttempt = (wasTimedOut = false) => {
    if (!total) return;
    const elapsed =
      quizStartedAtRef.current !== null ? Math.max(0, Math.round((Date.now() - quizStartedAtRef.current) / 1000)) : undefined;

    if (currentSourceId && fileName) {
      const attemptId = createId("att");
      const attempt: QuizAttempt<AnyQuestion> = {
        id: attemptId,
        createdAt: Date.now(),
        fileName,
        sourceId: currentSourceId,
        profile,
        mode,
        preguntas: quiz,
        answers,
        timeLimitMinutes: profile === "advanced" && useTimer ? timeLimitMinutes : undefined,
        elapsedSeconds: elapsed
      };
      setHistory((prev) => {
        const nextState = pushAttempt(prev, attempt);
        saveHistoryState(nextState);
        return nextState;
      });
      setLastAttemptId(attemptId);
    }

    setLastElapsedSeconds(elapsed);
    setTimedOut(wasTimedOut);
    setRemainingSeconds(null);
    goTo("result");
  };

  const isTimerRunning = screen === "quiz" && remainingSeconds !== null && remainingSeconds > 0;

  // Countdown tick for timed exams
  useEffect(() => {
    if (!isTimerRunning) return;
    const timerId = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [isTimerRunning]);

  // Auto-submit when countdown reaches 0
  useEffect(() => {
    if (screen === "quiz" && remainingSeconds === 0 && total > 0) {
      completeQuizAttempt(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, remainingSeconds, total]);

  const answerMcq = (shownLabel: Label) => {
    if (!current || current.kind !== "mcq" || !choices) return;
    if (revealMode === "instant" && feedback) return;

    const picked = choices.find((c) => c.label === shownLabel);
    if (!picked) return;

    setAnswers((prev) => {
      const copy = [...prev];
      copy[idx] = {
        kind: "mcq",
        selected: picked.originalLabel,
        correct: current.respuestaCorrecta
      };
      return copy;
    });

    if (revealMode === "instant") {
      const correctChoice = choices.find((c) => c.originalLabel === current.respuestaCorrecta);
      if (!correctChoice) return;
      const isCorrect = picked.originalLabel === current.respuestaCorrecta;
      const maxPoints = current.points || 1;
      setFeedback({
        kind: "mcq",
        selectedShown: picked.label,
        selectedText: picked.text,
        correctShown: correctChoice.label,
        correctText: correctChoice.text,
        isCorrect,
        earnedPoints: isCorrect ? maxPoints : 0,
        maxPoints,
        explanation: current.explanation
      });
    }
  };

  const toggleMulti = (shownLabel: Label) => {
    if (!current || current.kind !== "multi" || !choices) return;
    if (revealMode === "instant" && feedback) return;

    const picked = choices.find((c) => c.label === shownLabel);
    if (!picked) return;

    setAnswers((prev) => {
      const copy = [...prev];
      const existing = copy[idx];
      const curSelected = existing?.kind === "multi" ? existing.selected : [];
      const nextSelected = curSelected.includes(picked.originalLabel)
        ? curSelected.filter((l) => l !== picked.originalLabel)
        : [...curSelected, picked.originalLabel];
      copy[idx] = {
        kind: "multi",
        selected: nextSelected,
        correct: current.respuestasCorrectas
      };
      return copy;
    });
  };

  const checkMulti = () => {
    if (!current || current.kind !== "multi" || !choices || revealMode !== "instant" || feedback) return;
    const ans = answers[idx];
    const selectedOrig = ans?.kind === "multi" ? ans.selected : [];
    const score = computeQuestionScore(current, {
      kind: "multi",
      selected: selectedOrig,
      correct: current.respuestasCorrectas
    });

    const selectedShown = choices.filter((c) => selectedOrig.includes(c.originalLabel)).map((c) => c.label);
    const correctChoices = choices.filter((c) => current.respuestasCorrectas.includes(c.originalLabel));

    setFeedback({
      kind: "multi",
      selectedShown,
      correctShown: correctChoices.map((c) => c.label),
      correctTexts: correctChoices.map((c) => c.text),
      isFullCorrect: score.isFullCorrect,
      isPartial: score.isPartial,
      earnedPoints: score.earned,
      maxPoints: score.max,
      explanation: current.explanation
    });
  };

  const changeShort = (text: string) => {
    if (!current || current.kind !== "short") return;
    if (revealMode === "instant" && feedback) return;

    const isCorrect = evaluateShortAnswer(current, text);
    setAnswers((prev) => {
      const copy = [...prev];
      copy[idx] = { kind: "short", response: text, isCorrect };
      return copy;
    });
  };

  const checkShort = () => {
    if (!current || current.kind !== "short" || revealMode !== "instant" || feedback) return;
    const ans = answers[idx];
    const response = ans?.kind === "short" ? ans.response : "";
    const isCorrect = evaluateShortAnswer(current, response);
    const maxPoints = current.points || 1;
    setAnswers((prev) => {
      const copy = [...prev];
      copy[idx] = { kind: "short", response, isCorrect };
      return copy;
    });
    setFeedback({
      kind: "short",
      response,
      acceptedAnswers: current.acceptedAnswers,
      isCorrect,
      earnedPoints: isCorrect ? maxPoints : 0,
      maxPoints,
      explanation: current.explanation
    });
  };

  const changeMatch = (pairIdx: number, value: string | null) => {
    if (!current || current.kind !== "match") return;
    if (revealMode === "instant" && feedback) return;

    setAnswers((prev) => {
      const copy = [...prev];
      const existing = copy[idx];
      const baseSelections =
        existing?.kind === "match" ? [...existing.selections] : new Array<string | null>(current.pairs.length).fill(null);
      baseSelections[pairIdx] = value;
      copy[idx] = { kind: "match", selections: baseSelections };
      return copy;
    });
  };

  const checkMatch = () => {
    if (!current || current.kind !== "match" || revealMode !== "instant" || feedback) return;
    const ans = answers[idx];
    const selections = ans?.kind === "match" ? ans.selections : new Array<string | null>(current.pairs.length).fill(null);
    const { pairResults, correctPairs, totalPairs } = evaluateMatchAnswer(current, selections);
    const score = computeQuestionScore(current, { kind: "match", selections });

    setFeedback({
      kind: "match",
      pairResults,
      correctPairs,
      totalPairs,
      earnedPoints: score.earned,
      maxPoints: score.max,
      explanation: current.explanation
    });
  };

  const toggleFlag = (index: number) => {
    setFlagged((prev) => prev.map((val, i) => (i === index ? !val : val)));
  };

  const jumpTo = (index: number) => {
    if (index < 0 || index >= total) return;
    setIdx(index);
    setFeedback(null);
  };

  const next = () => {
    if (!total) return;
    const nextIdx = idx + 1;
    if (nextIdx >= total) {
      completeQuizAttempt(false);
      return;
    }
    setIdx(nextIdx);
    setFeedback(null);
  };

  const prev = () => {
    if (!total) return;
    const prevIdx = idx - 1;
    if (prevIdx < 0) return;
    setIdx(prevIdx);
    setFeedback(null);
  };

  const volverAlMenu = () => {
    goTo("menu");
    setProfile("classic");
    setMode("all");
    setRevealMode("instant");
    setUseTimer(false);
    setFileName(null);
    setLoaded([]);
    setLoadError(null);
    setLoadWarnings([]);
    setAutoUpgradedNotice(false);
    setCurrentSourceId(null);
    setHideSetupFilePicker(false);
    resetRun();
  };

  const progressPct = total ? Math.round(((idx + (feedback ? 1 : 0)) / total) * 100) : 0;
  const answeredCount = useMemo(() => answers.filter(isAnswerFilled).length, [answers]);

  const choices = choiceSets[idx] ?? null;
  const matchOptions = matchOptionSets[idx] ?? null;

  const showHero = screen === "menu" || screen === "exit";

  const toggleTheme = () => {
    setTheme((cur) => (cur === "dark" ? "light" : "dark"));
  };

  const openHistory = () => {
    goTo("history");
  };

  const openReview = (attemptId: string) => {
    const url = new URL(window.location.href);
    url.pathname = "/review";
    url.searchParams.set("attempt", attemptId);
    window.history.pushState(null, "", url.toString());
    setReviewAttemptId(attemptId);
    setReviewOpen(0);
    setScreen("review");
  };

  const retakeAttempt = (attempt: QuizAttempt<AnyQuestion>) => {
    setProfile(attempt.profile);
    setFileName(attempt.fileName);
    setLoaded(attempt.preguntas);
    setCurrentSourceId(attempt.sourceId);
    setMode(attempt.mode);
    if (attempt.timeLimitMinutes) {
      setUseTimer(true);
      setTimeLimitMinutes(attempt.timeLimitMinutes);
    } else {
      setUseTimer(false);
    }
    setLoadError(null);
    setLoadWarnings([]);
    setAutoUpgradedNotice(false);
    setHideSetupFilePicker(true);
    resetRun();
    startQuizWith(
      attempt.preguntas,
      attempt.mode,
      attempt.preguntas.length,
      attempt.profile,
      true,
      Boolean(attempt.timeLimitMinutes),
      attempt.timeLimitMinutes ?? timeLimitMinutes
    );
    goTo("quiz");
  };

  const loadSourceToSetup = (src: QuizSource<AnyQuestion>) => {
    const isAdv = isAdvancedQuestionSet(src.preguntas) || Boolean(src.suggestedTimeLimitMinutes);
    setProfile(isAdv ? "advanced" : "classic");
    setFileName(src.fileName);
    setLoaded(src.preguntas);
    setCurrentSourceId(src.id);
    if (src.suggestedTimeLimitMinutes) {
      setUseTimer(true);
      setTimeLimitMinutes(src.suggestedTimeLimitMinutes);
    }
    setLoadError(null);
    setLoadWarnings([]);
    setAutoUpgradedNotice(false);
    setHideSetupFilePicker(true);
    resetRun();
    goTo("setup");
  };

  const handleDeleteAttempt = (attemptId: string) => {
    setHistory((prev) => {
      const next = deleteAttempt(prev, attemptId);
      saveHistoryState(next);
      return next;
    });
  };

  const handleDeleteSource = (sourceId: string) => {
    setHistory((prev) => {
      const next = deleteSource(prev, sourceId);
      saveHistoryState(next);
      return next;
    });
  };

  const handleToggleShortOverride = (attemptId: string, questionIdx: number, nextValid: boolean) => {
    setHistory((prev) => {
      const next = toggleShortManualOverride(prev, attemptId, questionIdx, nextValid);
      saveHistoryState(next);
      return next;
    });
  };

  const openSetupWithProfile = (targetProfile: EvaluationProfile) => {
    setProfile(targetProfile);
    setAutoUpgradedNotice(false);
    setHideSetupFilePicker(false);
    goTo("setup");
  };

  const tryExampleFromMenu = () => {
    loadContent(JSON_TEMPLATE, "ejemplo-evaluacion.json", "advanced");
    setHideSetupFilePicker(true);
    goTo("setup");
  };

  const attForReview = reviewAttemptId ? history.attempts.find((a) => a.id === reviewAttemptId) : undefined;

  return (
    <div className="container py-4 py-md-5">
      <div className="row justify-content-center">
        <div className="col-12 col-md-10 col-lg-8">
          <QuizHeader
            showHero={showHero}
            theme={theme}
            fileName={fileName}
            onToggleTheme={toggleTheme}
            onHistory={openHistory}
            onSetup={() => {
              setHideSetupFilePicker(false);
              goTo("setup");
            }}
            onMenu={volverAlMenu}
          />

          {screen === "menu" && (
            <MenuScreen
              history={history}
              onSetupClassic={() => openSetupWithProfile("classic")}
              onSetupAdvanced={() => openSetupWithProfile("advanced")}
              onTryExample={tryExampleFromMenu}
              onLoadSource={loadSourceToSetup}
              onRetakeLast={retakeAttempt}
              onHistory={openHistory}
              onExit={tryCloseApp}
            />
          )}

          {screen === "exit" && <ExitScreen onTryClose={tryCloseApp} onBackToMenu={() => goTo("menu", { replace: true })} />}

          {screen === "setup" && (
            <SetupScreen
              profile={profile}
              mode={mode}
              customCount={customCount}
              revealMode={revealMode}
              useTimer={useTimer}
              timeLimitMinutes={timeLimitMinutes}
              shuffleQuestions={shuffleQuestions}
              fileName={fileName}
              loadedQuestions={loaded}
              loadError={loadError}
              loadWarnings={loadWarnings}
              autoUpgradedNotice={autoUpgradedNotice}
              hideFilePicker={hideSetupFilePicker}
              onProfileChange={(p) => {
                setProfile(p);
                setAutoUpgradedNotice(false);
                if (p === "classic" && mode === "custom") setMode("all");
              }}
              onModeChange={setMode}
              onCustomCountChange={setCustomCount}
              onRevealModeChange={setRevealMode}
              onUseTimerChange={setUseTimer}
              onTimeLimitMinutesChange={setTimeLimitMinutes}
              onShuffleQuestionsChange={setShuffleQuestions}
              onFileSelected={(f) => void loadFile(f)}
              onRawContentLoaded={(raw, name) => loadContent(raw, name)}
              onShowFilePicker={() => setHideSetupFilePicker(false)}
              onBack={() => goTo("menu")}
              onHistory={openHistory}
              onStart={startQuiz}
            />
          )}

          {screen === "history" && (
            <HistoryScreen
              history={history}
              onBack={() => goTo("menu")}
              onLoadSource={loadSourceToSetup}
              onDeleteSource={handleDeleteSource}
              onOpenReview={openReview}
              onRetake={retakeAttempt}
              onDeleteAttempt={handleDeleteAttempt}
            />
          )}

          {screen === "review" &&
            (attForReview ? (
              <ReviewScreen
                attempt={attForReview}
                reviewOpen={reviewOpen}
                onToggleOpen={(i) => setReviewOpen((cur) => (cur === i ? -1 : i))}
                onToggleShortOverride={handleToggleShortOverride}
                onBackToHistory={() => goTo("history")}
                onRetake={() => retakeAttempt(attForReview)}
              />
            ) : (
              <div className="card shadow-sm rounded-4">
                <div className="card-body p-3 p-sm-4">
                  <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-2">
                    <h2 className="h4 mb-0">Revisión</h2>
                    <button className="btn btn-outline-secondary" onClick={() => goTo("history")}>
                      Volver
                    </button>
                  </div>
                  <div className="alert alert-warning mb-0">No se encontró ese intento.</div>
                </div>
              </div>
            ))}

          {screen === "quiz" && quiz.length === 0 && <EmptyQuizScreen onGoSetup={() => goTo("setup", { replace: true })} />}

          {screen === "quiz" && current && (
            <QuizScreen
              profile={profile}
              idx={idx}
              total={total}
              correctCount={liveSummary.fullCorrectCount}
              earnedPoints={liveSummary.earnedPoints}
              maxPoints={liveSummary.maxPoints}
              answeredCount={answeredCount}
              mode={mode}
              revealMode={revealMode}
              question={current}
              choices={choices}
              matchOptions={matchOptions}
              currentAnswer={answers[idx]}
              allAnswers={answers}
              flagged={flagged}
              feedback={feedback}
              progressPct={progressPct}
              remainingSeconds={remainingSeconds}
              onAnswerMcq={answerMcq}
              onToggleMulti={toggleMulti}
              onCheckMulti={checkMulti}
              onChangeShort={changeShort}
              onCheckShort={checkShort}
              onChangeMatch={changeMatch}
              onCheckMatch={checkMatch}
              onToggleFlag={toggleFlag}
              onJumpTo={jumpTo}
              onNext={() => (revealMode === "final" ? setIdx((x) => Math.min(x + 1, total - 1)) : next())}
              onPrev={prev}
              onFinalize={() => completeQuizAttempt(false)}
              onMenu={volverAlMenu}
            />
          )}

          {screen === "result" && (
            <ResultScreen
              profile={profile}
              correct={liveSummary.fullCorrectCount}
              total={total}
              earnedPoints={liveSummary.earnedPoints}
              maxPoints={liveSummary.maxPoints}
              nota={liveSummary.notaOver20}
              elapsedSeconds={lastElapsedSeconds}
              timedOut={timedOut}
              canRepeat={!!loaded.length}
              canReview={!!lastAttemptId}
              onReview={() => lastAttemptId && openReview(lastAttemptId)}
              onRepeat={() => {
                resetRun();
                startQuiz();
              }}
              onSetup={() => goTo("setup")}
              onHistory={openHistory}
              onMenu={volverAlMenu}
            />
          )}
        </div>
      </div>
    </div>
  );
}
