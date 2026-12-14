import { useState } from "react";
import { isAnswerFilled } from "../../../lib/questions";
import type {
  AnyQuestion,
  Choice,
  EvaluationProfile,
  Feedback,
  Label,
  Mode,
  QuestionAnswer,
  RevealMode
} from "../../../lib/quizTypes";
import { FormattedText } from "../FormattedText";

type Props = {
  profile: EvaluationProfile;
  idx: number;
  total: number;
  correctCount: number;
  earnedPoints: number;
  maxPoints: number;
  answeredCount: number;
  mode: Mode;
  revealMode: RevealMode;
  question: AnyQuestion;
  choices: Choice[] | null;
  matchOptions: string[] | null;
  currentAnswer: QuestionAnswer | undefined;
  allAnswers: QuestionAnswer[];
  flagged: boolean[];
  feedback: Feedback | null;
  progressPct: number;
  remainingSeconds: number | null;
  onAnswerMcq: (shown: Label) => void;
  onToggleMulti: (shown: Label) => void;
  onCheckMulti: () => void;
  onChangeShort: (text: string) => void;
  onCheckShort: () => void;
  onChangeMatch: (pairIdx: number, value: string | null) => void;
  onCheckMatch: () => void;
  onToggleFlag: (index: number) => void;
  onJumpTo: (index: number) => void;
  onNext: () => void;
  onPrev: () => void;
  onFinalize: () => void;
  onMenu: () => void;
};

function formatTime(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function QuizScreen({
  profile,
  idx,
  total,
  correctCount,
  earnedPoints,
  maxPoints,
  answeredCount,
  mode,
  revealMode,
  question,
  choices,
  matchOptions,
  currentAnswer,
  allAnswers,
  flagged,
  feedback,
  progressPct,
  remainingSeconds,
  onAnswerMcq,
  onToggleMulti,
  onCheckMulti,
  onChangeShort,
  onCheckShort,
  onChangeMatch,
  onCheckMatch,
  onToggleFlag,
  onJumpTo,
  onNext,
  onPrev,
  onFinalize,
  onMenu
}: Props) {
  const [hideTimer, setHideTimer] = useState(false);
  const [showNav, setShowNav] = useState(true);
  const isLast = idx + 1 >= total;
  const isAdvanced = profile === "advanced";
  const isFlagged = Boolean(flagged[idx]);

  const shortText = currentAnswer?.kind === "short" ? currentAnswer.response : "";
  const matchSelections = currentAnswer?.kind === "match" ? currentAnswer.selections : [];
  const multiSelectedOriginal = currentAnswer?.kind === "multi" ? currentAnswer.selected : [];

  const modeLabel = mode === "20" ? "20 preguntas" : mode === "custom" ? `${total} preguntas` : "Completo";

  return (
    <div className="card shadow-sm rounded-4">
      <div className="card-body p-3 p-sm-4">
        <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-2">
          <div className="text-body-secondary">
            Pregunta <b>{idx + 1}</b> de <b>{total}</b>
            <span className="mx-2">·</span>
            {revealMode === "instant" ? (
              isAdvanced ? (
                <>
                  Puntos: <b>{earnedPoints}</b> / <b>{maxPoints}</b>
                </>
              ) : (
                <>
                  Aciertos: <b>{correctCount}</b>
                </>
              )
            ) : (
              <>
                Respondidas: <b>{answeredCount}</b>
              </>
            )}
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            {isAdvanced && (
              <span className="badge text-bg-secondary">
                {question.points} {question.points === 1 ? "pt" : "pts"}
              </span>
            )}
            {remainingSeconds !== null && (
              <div className="d-flex align-items-center gap-1">
                {!hideTimer && (
                  <span
                    className={`badge ${
                      remainingSeconds <= 60
                        ? "text-bg-danger"
                        : remainingSeconds <= 180
                          ? "text-bg-warning"
                          : "bg-body-secondary text-body border"
                    }`}
                  >
                    Tiempo: {formatTime(remainingSeconds)}
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm py-0 px-2"
                  style={{ fontSize: "0.75rem" }}
                  onClick={() => setHideTimer((v) => !v)}
                >
                  {hideTimer ? "Mostrar reloj" : "Ocultar"}
                </button>
              </div>
            )}
            <span className="text-body-secondary small">
              Modo: <b>{modeLabel}</b>
            </span>
          </div>
        </div>

        <div
          className="progress mb-3"
          style={{ height: "6px" }}
          role="progressbar"
          aria-label="Progreso"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="progress-bar" style={{ width: `${progressPct}%` }} />
        </div>

        {isAdvanced && (
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div className="d-flex align-items-center gap-2">
              {revealMode === "final" && (
                <button
                  type="button"
                  className={`btn btn-sm ${isFlagged ? "btn-warning" : "btn-outline-secondary"}`}
                  onClick={() => onToggleFlag(idx)}
                >
                  {isFlagged ? "Marcada (revisar)" : "Marcar pregunta"}
                </button>
              )}
              <span className="badge bg-body-secondary text-body border">
                {question.kind === "mcq"
                  ? "Selección múltiple"
                  : question.kind === "multi"
                    ? "Múltiple respuesta"
                    : question.kind === "short"
                      ? "Respuesta corta / código"
                      : "Emparejamiento"}
              </span>
            </div>

            {revealMode === "final" && total > 1 && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setShowNav((v) => !v)}
              >
                {showNav ? "Ocultar mapa" : "Mapa de preguntas"}
              </button>
            )}
          </div>
        )}

        {isAdvanced && revealMode === "final" && total > 1 && showNav && (
          <div className="p-2 border rounded-3 bg-body-tertiary mb-3">
            <div className="quiz-nav-grid">
              {Array.from({ length: total }, (_, i) => {
                const answered = isAnswerFilled(allAnswers[i]);
                const isMarked = Boolean(flagged[i]);
                const isCurrent = i === idx;

                let btnCls = "btn btn-sm quiz-nav-pill ";
                if (isCurrent) btnCls += "btn-primary";
                else if (isMarked) btnCls += "btn-warning";
                else if (answered) btnCls += "btn-outline-success";
                else btnCls += "btn-outline-secondary";

                return (
                  <button
                    key={i}
                    type="button"
                    className={btnCls}
                    onClick={() => onJumpTo(i)}
                    title={`Pregunta ${i + 1}${isMarked ? " (Marcada)" : answered ? " (Respondida)" : " (Sin responder)"}`}
                  >
                    {i + 1}
                    {isMarked ? "*" : ""}
                  </button>
                );
              })}
            </div>
            <div className="d-flex flex-wrap gap-3 mt-2 text-body-secondary" style={{ fontSize: "0.72rem" }}>
              <span>
                <span className="badge text-bg-primary me-1">&nbsp;</span>Actual
              </span>
              <span>
                <span className="badge text-bg-success me-1">&nbsp;</span>Respondida
              </span>
              <span>
                <span className="badge text-bg-warning me-1">&nbsp;</span>Marcada (*)
              </span>
              <span>
                <span className="badge bg-body-secondary text-body border me-1">&nbsp;</span>Pendiente
              </span>
            </div>
          </div>
        )}

        <div className="p-3 border rounded bg-body-tertiary mb-3">
          <FormattedText text={question.enunciado} />
        </div>

        {/* MCQ Renderer */}
        {question.kind === "mcq" && choices && (
          <div className="d-grid gap-2">
            {choices.map((c) => {
              const selectedOriginal = currentAnswer?.kind === "mcq" ? currentAnswer.selected : null;
              const isSelectedShown = feedback?.kind === "mcq" && feedback.selectedShown === c.label;
              const isCorrectShown = feedback?.kind === "mcq" && feedback.correctShown === c.label;
              const isSelectedOriginal = selectedOriginal !== null && c.originalLabel === selectedOriginal;

              let className = "btn btn-outline-primary text-start text-break";
              if (revealMode === "final") {
                className = isSelectedOriginal
                  ? "btn btn-primary text-start text-break"
                  : "btn btn-outline-primary text-start text-break";
              } else if (feedback?.kind === "mcq") {
                if (isSelectedShown && feedback.isCorrect) className = "btn btn-success text-start text-break";
                else if (isSelectedShown && !feedback.isCorrect) className = "btn btn-danger text-start text-break";
                else if (isCorrectShown) className = "btn btn-outline-success text-start text-break";
                else className = "btn btn-outline-secondary text-start text-break";
              }

              return (
                <button
                  key={c.label}
                  className={className}
                  onClick={() => onAnswerMcq(c.label)}
                  disabled={revealMode === "instant" ? !!feedback : false}
                >
                  <b className="me-2">{c.label})</b> {c.text}
                </button>
              );
            })}
          </div>
        )}

        {/* Multi-Answer Checkbox Renderer */}
        {question.kind === "multi" && choices && (
          <div>
            <div className="small text-body-secondary mb-2">
              Selecciona {question.respuestasCorrectas.length}{" "}
              {question.respuestasCorrectas.length === 1 ? "opción correcta" : "opciones correctas"} (marcadas:{" "}
              <b>
                {multiSelectedOriginal.length}/{question.respuestasCorrectas.length}
              </b>
              ):
            </div>
            <div className="d-grid gap-2">
              {choices.map((c) => {
                const isSelectedOriginal = multiSelectedOriginal.includes(c.originalLabel);
                const isSelectedShown = feedback?.kind === "multi" && feedback.selectedShown.includes(c.label);
                const isCorrectShown = feedback?.kind === "multi" && feedback.correctShown.includes(c.label);

                let className = "btn btn-outline-primary text-start text-break d-flex align-items-start gap-2";
                if (revealMode === "final" || !feedback) {
                  className = isSelectedOriginal
                    ? "btn btn-primary text-start text-break d-flex align-items-start gap-2"
                    : "btn btn-outline-primary text-start text-break d-flex align-items-start gap-2";
                } else if (feedback.kind === "multi") {
                  if (isSelectedShown && isCorrectShown) {
                    className = "btn btn-success text-start text-break d-flex align-items-start gap-2";
                  } else if (isSelectedShown && !isCorrectShown) {
                    className = "btn btn-danger text-start text-break d-flex align-items-start gap-2";
                  } else if (isCorrectShown) {
                    className = "btn btn-outline-success text-start text-break d-flex align-items-start gap-2";
                  } else {
                    className = "btn btn-outline-secondary text-start text-break d-flex align-items-start gap-2";
                  }
                }

                const checkedVisual = revealMode === "final" || !feedback ? isSelectedOriginal : isSelectedShown;

                return (
                  <button
                    key={c.label}
                    type="button"
                    className={className}
                    onClick={() => onToggleMulti(c.label)}
                    disabled={revealMode === "instant" ? !!feedback : false}
                  >
                    <span className="font-monospace flex-shrink-0">{checkedVisual ? "[✓]" : "[ ]"}</span>
                    <span>
                      <b className="me-2">{c.label})</b>
                      {c.text}
                    </span>
                  </button>
                );
              })}
            </div>

            {revealMode === "instant" && !feedback && (
              <div className="d-flex justify-content-end mt-3">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={onCheckMulti}
                  disabled={multiSelectedOriginal.length === 0}
                >
                  Comprobar selección
                </button>
              </div>
            )}
          </div>
        )}

        {/* Short Answer Renderer */}
        {question.kind === "short" && (
          <div>
            <label htmlFor="short-answer-input" className="form-label small text-body-secondary">
              Respuesta:
            </label>
            {question.multiline ? (
              <textarea
                id="short-answer-input"
                className="form-control quiz-code-input"
                rows={5}
                placeholder={question.placeholder ?? "Escribe tu respuesta o fragmento de código..."}
                value={shortText}
                onChange={(e) => onChangeShort(e.target.value)}
                disabled={revealMode === "instant" && !!feedback}
              />
            ) : (
              <input
                id="short-answer-input"
                type="text"
                className="form-control quiz-code-input"
                placeholder={question.placeholder ?? "Escribe tu respuesta..."}
                value={shortText}
                onChange={(e) => onChangeShort(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && revealMode === "instant" && !feedback && shortText.trim()) {
                    e.preventDefault();
                    onCheckShort();
                  }
                }}
                disabled={revealMode === "instant" && !!feedback}
              />
            )}

            {revealMode === "instant" && !feedback && (
              <div className="d-flex justify-content-end mt-3">
                <button className="btn btn-primary" onClick={onCheckShort} disabled={!shortText.trim()}>
                  Comprobar respuesta
                </button>
              </div>
            )}
          </div>
        )}

        {/* Match Renderer */}
        {question.kind === "match" && matchOptions && (
          <div>
            <div className="list-group">
              {question.pairs.map((pair, pIdx) => {
                const selectedVal = matchSelections[pIdx] ?? "";
                const pairFeedback = feedback?.kind === "match" ? feedback.pairResults[pIdx] : undefined;
                let rowCls = "list-group-item";
                if (pairFeedback) {
                  rowCls += pairFeedback.isCorrect ? " list-group-item-success" : " list-group-item-danger";
                }

                return (
                  <div key={pIdx} className={rowCls}>
                    <div className="row g-2 align-items-center">
                      <div className="col-12 col-md-5 fw-semibold text-break">{pair.prompt}</div>
                      <div className="col-12 col-md-7">
                        <select
                          className="form-select"
                          value={selectedVal}
                          onChange={(e) => onChangeMatch(pIdx, e.target.value || null)}
                          disabled={revealMode === "instant" && !!feedback}
                        >
                          <option value="">Elegir...</option>
                          {matchOptions.map((opt, oIdx) => (
                            <option key={oIdx} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {pairFeedback && !pairFeedback.isCorrect && (
                          <div className="small mt-1">
                            Correcta: <b>{pairFeedback.expected}</b>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {revealMode === "instant" && !feedback && (
              <div className="d-flex justify-content-end mt-3">
                <button
                  className="btn btn-primary"
                  onClick={onCheckMatch}
                  disabled={question.pairs.some((_, pIdx) => !matchSelections[pIdx])}
                >
                  Comprobar emparejamiento
                </button>
              </div>
            )}
          </div>
        )}

        {/* Instant Feedback Panel */}
        {revealMode === "instant" && feedback && (
          <div className="mt-3">
            {feedback.kind === "mcq" && (
              <div className={`alert ${feedback.isCorrect ? "alert-success" : "alert-danger"} mb-3`}>
                {feedback.isCorrect ? (
                  <>
                    <b>¡Correcto!</b> Elegiste {feedback.selectedShown}) {feedback.selectedText}
                  </>
                ) : (
                  <>
                    <b>Incorrecto.</b> Elegiste {feedback.selectedShown}) {feedback.selectedText}
                    <br />
                    La respuesta correcta era {feedback.correctShown}) {feedback.correctText}
                  </>
                )}
                {feedback.explanation && <div className="small mt-2 pt-2 border-top">{feedback.explanation}</div>}
              </div>
            )}

            {feedback.kind === "multi" && (
              <div
                className={`alert ${
                  feedback.isFullCorrect
                    ? "alert-success"
                    : feedback.isPartial
                      ? "alert-warning"
                      : "alert-danger"
                } mb-3`}
              >
                <div>
                  <b>
                    {feedback.isFullCorrect
                      ? "¡Correcto!"
                      : feedback.isPartial
                        ? "Parcialmente correcto."
                        : "Incorrecto."}
                  </b>{" "}
                  ({feedback.earnedPoints} / {feedback.maxPoints} pts)
                </div>
                {!feedback.isFullCorrect && (
                  <div className="small mt-1">
                    Correctas:{" "}
                    <b>
                      {feedback.correctShown.map((lab, i) => `${lab}) ${feedback.correctTexts[i] ?? ""}`).join(" · ")}
                    </b>
                  </div>
                )}
                {feedback.explanation && <div className="small mt-2 pt-2 border-top">{feedback.explanation}</div>}
              </div>
            )}

            {feedback.kind === "short" && (
              <div className={`alert ${feedback.isCorrect ? "alert-success" : "alert-danger"} mb-3`}>
                {feedback.isCorrect ? (
                  <>
                    <b>¡Correcto!</b> (+{feedback.earnedPoints} pts)
                  </>
                ) : (
                  <>
                    <b>No coincide exactamente.</b>
                    <div className="mt-1">
                      Respuesta(s) esperada(s):
                      {feedback.acceptedAnswers.map((a, i) => (
                        <pre key={i} className="quiz-codeblock mt-1 mb-1">
                          <code>{a}</code>
                        </pre>
                      ))}
                    </div>
                  </>
                )}
                {feedback.explanation && <div className="small mt-2 pt-2 border-top">{feedback.explanation}</div>}
              </div>
            )}

            {feedback.kind === "match" && (
              <div
                className={`alert ${
                  feedback.correctPairs === feedback.totalPairs
                    ? "alert-success"
                    : feedback.correctPairs > 0
                      ? "alert-warning"
                      : "alert-danger"
                } mb-3`}
              >
                <b>
                  Emparejamientos correctos: {feedback.correctPairs} / {feedback.totalPairs}
                </b>{" "}
                ({feedback.earnedPoints} / {feedback.maxPoints} pts)
                {feedback.explanation && <div className="small mt-2 pt-2 border-top">{feedback.explanation}</div>}
              </div>
            )}

            <div className="d-flex flex-wrap justify-content-between gap-2">
              <button className="btn btn-outline-secondary" onClick={onMenu}>
                Menú principal
              </button>
              <button className="btn btn-primary" onClick={onNext}>
                {isLast ? "Ver resultado" : "Siguiente"}
              </button>
            </div>
          </div>
        )}

        {/* Final Mode Navigation */}
        {revealMode === "final" && (
          <div className="mt-3">
            <div className="d-flex flex-wrap justify-content-between gap-2">
              <button className="btn btn-outline-secondary" onClick={onMenu}>
                Menú principal
              </button>
              <div className="d-flex gap-2">
                <button className="btn btn-outline-primary" onClick={onPrev} disabled={idx === 0}>
                  Anterior
                </button>
                {isLast ? (
                  <button className="btn btn-primary" onClick={onFinalize}>
                    Finalizar evaluación
                  </button>
                ) : (
                  <button className="btn btn-outline-primary" onClick={onNext}>
                    Siguiente
                  </button>
                )}
              </div>
            </div>
            {isAdvanced && !isLast && (
              <div className="d-flex justify-content-end mt-2">
                <button type="button" className="btn btn-link btn-sm text-decoration-none p-0" onClick={onFinalize}>
                  Entregar y finalizar ahora
                </button>
              </div>
            )}
            <div className="small text-body-secondary mt-2">
              En este modo no se muestra la respuesta correcta hasta finalizar. Puedes volver atrás y cambiar tu elección.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
