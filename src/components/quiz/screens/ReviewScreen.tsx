import { useState } from "react";
import { computeAttemptSummary, computeQuestionScore, evaluateMatchAnswer } from "../../../lib/questions";
import { ALL_LABELS, type AnyQuestion, type QuizAttempt } from "../../../lib/quizTypes";
import { FormattedText } from "../FormattedText";

type Props = {
  attempt: QuizAttempt<AnyQuestion>;
  reviewOpen: number;
  onToggleOpen: (idx: number) => void;
  onToggleShortOverride: (attemptId: string, questionIdx: number, nextValid: boolean) => void;
  onBackToHistory: () => void;
  onRetake: () => void;
};

export function ReviewScreen({
  attempt,
  reviewOpen,
  onToggleOpen,
  onToggleShortOverride,
  onBackToHistory,
  onRetake
}: Props) {
  const [filterMode, setFilterMode] = useState<"all" | "attention">("all");
  const totalQ = attempt.preguntas.length;
  const summary = computeAttemptSummary(attempt.preguntas, attempt.answers);

  const visibleIndices = attempt.preguntas
    .map((q, i) => {
      const score = computeQuestionScore(q, attempt.answers[i]);
      return { i, score };
    })
    .filter(({ score }) => (filterMode === "all" ? true : !score.isFullCorrect));

  return (
    <div className="card shadow-sm rounded-4">
      <div className="card-body p-3 p-sm-4">
        <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-2">
          <div className="min-w-0">
            <h2 className="h4 mb-0">Revisión</h2>
            <div className="text-body-secondary small text-break">
              {attempt.fileName} · {new Date(attempt.createdAt).toLocaleString()} ·{" "}
              {attempt.profile === "advanced" ? "Evaluación avanzada" : "Clásico"} · Modo:{" "}
              {attempt.mode === "20" ? "20" : attempt.mode === "custom" ? totalQ : "Completo"}
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-outline-secondary" onClick={onBackToHistory}>
              Historial
            </button>
            <button className="btn btn-primary" onClick={onRetake}>
              Repetir
            </button>
          </div>
        </div>

        <div className="row g-3 my-1">
          <div className="col-12 col-md-4">
            <div className="p-3 border rounded bg-body-tertiary">
              <div className="text-body-secondary">Correctas completas</div>
              <div className="h4 mb-0">
                {summary.fullCorrectCount} / {totalQ}
              </div>
            </div>
          </div>
          <div className="col-12 col-md-4">
            <div className="p-3 border rounded bg-body-tertiary">
              <div className="text-body-secondary">Puntaje</div>
              <div className="h4 mb-0">
                {summary.earnedPoints} / {summary.maxPoints}
              </div>
            </div>
          </div>
          <div className="col-12 col-md-4">
            <div className="p-3 border rounded bg-body-tertiary">
              <div className="text-body-secondary">Nota sobre 20</div>
              <div className="h4 mb-0">{summary.notaOver20.toFixed(2)} / 20</div>
            </div>
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mt-3 mb-2">
          <div className="btn-group btn-group-sm" role="group">
            <button
              type="button"
              className={`btn ${filterMode === "all" ? "btn-primary" : "btn-outline-primary"}`}
              onClick={() => setFilterMode("all")}
            >
              Todas ({totalQ})
            </button>
            <button
              type="button"
              className={`btn ${filterMode === "attention" ? "btn-primary" : "btn-outline-primary"}`}
              onClick={() => setFilterMode("attention")}
            >
              Falladas / Sin responder ({totalQ - summary.fullCorrectCount})
            </button>
          </div>
        </div>

        <div className="mt-2">
          {visibleIndices.length === 0 ? (
            <div className="alert alert-success">¡Todas las preguntas están correctas!</div>
          ) : (
            visibleIndices.map(({ i, score }) => {
              const q = attempt.preguntas[i]!;
              const ans = attempt.answers[i];
              const isOpen = reviewOpen === i;

              let badgeCls = "text-bg-danger";
              let badgeText = "MAL";
              if (!score.isAnswered) {
                badgeCls = "text-bg-secondary";
                badgeText = "SR";
              } else if (score.isFullCorrect) {
                badgeCls = "text-bg-success";
                badgeText = "OK";
              } else if (score.isPartial) {
                badgeCls = "text-bg-warning";
                badgeText = "PARCIAL";
              }

              return (
                <div className="card mb-2 overflow-hidden" key={i}>
                  <button
                    type="button"
                    className="btn w-100 bg-body-tertiary border-0 rounded-0 text-start d-flex flex-wrap justify-content-between align-items-center gap-2 p-2 px-3"
                    onClick={() => onToggleOpen(i)}
                  >
                    <div>
                      <span className={`badge me-2 ${badgeCls}`}>{badgeText}</span>
                      <b>Pregunta {i + 1}</b>
                      <span className="text-body-secondary ms-2 small">
                        ({score.earned} / {score.max} pts) · clic para {isOpen ? "ocultar" : "ver"}
                      </span>
                    </div>
                    <span className="badge bg-body-secondary text-body border">
                      {q.kind === "mcq"
                        ? "Opción múltiple"
                        : q.kind === "multi"
                          ? "Múltiple respuesta"
                          : q.kind === "short"
                            ? "Respuesta corta"
                            : "Emparejamiento"}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="card-body border-top">
                      <FormattedText text={q.enunciado} className="mb-3" />

                      {(q.kind === "mcq" || q.kind === "multi") && (
                        <div className="list-group">
                          {q.opciones.map((text, optIdx) => {
                            const lab = ALL_LABELS[optIdx]!;
                            const isSel =
                              q.kind === "mcq"
                                ? ans?.kind === "mcq" && ans.selected === lab
                                : ans?.kind === "multi" && ans.selected.includes(lab);
                            const isCor =
                              q.kind === "mcq"
                                ? q.respuestaCorrecta === lab
                                : q.respuestasCorrectas.includes(lab);
                            let cls = "list-group-item";
                            if (isSel && isCor) cls += " list-group-item-success";
                            else if (isSel && !isCor) cls += " list-group-item-danger";
                            else if (isCor) cls += " list-group-item-success";
                            return (
                              <div key={lab} className={`${cls} text-break`}>
                                <b className="me-2">{lab})</b> {text}
                                {isSel && <span className="badge text-bg-dark ms-2">Tu elección</span>}
                                {isCor && <span className="badge text-bg-success ms-2">Correcta</span>}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {q.kind === "short" && (
                        <div>
                          <div className="mb-2">
                            <div className="small text-body-secondary mb-1">Tu respuesta:</div>
                            {ans?.kind === "short" && ans.response.trim() ? (
                              <pre className="quiz-codeblock mb-0">
                                <code>{ans.response}</code>
                              </pre>
                            ) : (
                              <div className="text-body-secondary fst-italic">Sin responder</div>
                            )}
                          </div>

                          <div className="mb-2">
                            <div className="small text-body-secondary mb-1">Respuesta(s) aceptada(s):</div>
                            {q.acceptedAnswers.map((acc, idx2) => (
                              <pre key={idx2} className="quiz-codeblock mb-1">
                                <code>{acc}</code>
                              </pre>
                            ))}
                          </div>

                          {ans?.kind === "short" && (
                            <div className="mt-2">
                              <button
                                type="button"
                                className={`btn btn-sm ${
                                  score.isFullCorrect ? "btn-outline-secondary" : "btn-outline-success"
                                }`}
                                onClick={() => onToggleShortOverride(attempt.id, i, !score.isFullCorrect)}
                              >
                                {score.isFullCorrect
                                  ? "Marcar como incorrecta (revisión manual)"
                                  : "Mi respuesta era equivalente: marcar como correcta"}
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {q.kind === "match" && (
                        <div className="list-group">
                          {evaluateMatchAnswer(q, ans?.kind === "match" ? ans.selections : []).pairResults.map(
                            (res, pIdx) => (
                              <div
                                key={pIdx}
                                className={`list-group-item text-break ${
                                  res.isCorrect ? "list-group-item-success" : "list-group-item-danger"
                                }`}
                              >
                                <div className="fw-semibold">{res.prompt}</div>
                                <div className="small">
                                  Tu elección: <b>{res.selected ?? "Sin responder"}</b>
                                </div>
                                {!res.isCorrect && (
                                  <div className="small">
                                    Correcta: <b>{res.expected}</b>
                                  </div>
                                )}
                              </div>
                            )
                          )}
                        </div>
                      )}

                      {q.explanation && (
                        <div className="alert alert-secondary py-2 small mt-3 mb-0">
                          <b>Explicación:</b> {q.explanation}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="alert alert-info mt-3 mb-0">
          Nota: en selección múltiple esta revisión muestra las opciones en el orden original y tu respuesta guardada.
          En respuestas cortas puedes ajustar la validación manual si escribiste una variante equivalente.
        </div>
      </div>
    </div>
  );
}
