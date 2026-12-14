import { computeAttemptSummary, isAdvancedQuestionSet } from "../../../lib/questions";
import type { AnyQuestion, HistoryStateV3, QuizAttempt, QuizSource } from "../../../lib/quizTypes";

type Props = {
  history: HistoryStateV3<AnyQuestion>;
  onBack: () => void;
  onLoadSource: (src: QuizSource<AnyQuestion>) => void;
  onDeleteSource: (sourceId: string) => void;
  onOpenReview: (attemptId: string) => void;
  onRetake: (attempt: QuizAttempt<AnyQuestion>) => void;
  onDeleteAttempt: (attemptId: string) => void;
};

export function HistoryScreen({
  history,
  onBack,
  onLoadSource,
  onDeleteSource,
  onOpenReview,
  onRetake,
  onDeleteAttempt
}: Props) {
  return (
    <div className="card shadow-sm rounded-4">
      <div className="card-body p-3 p-sm-4">
        <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-2">
          <h2 className="h4 mb-0">Historial</h2>
          <button className="btn btn-outline-secondary" onClick={onBack}>
            Volver
          </button>
        </div>
        <p className="text-body-secondary mb-4">
          Repite cuestionarios anteriores, revisa tus notas y consulta qué marcaste o escribiste en cada pregunta.
        </p>

        <div className="row g-4">
          <div className="col-12 col-lg-5">
            <h3 className="h6 text-uppercase text-body-secondary">Cuestionarios cargados</h3>
            {Object.keys(history.sources).length === 0 ? (
              <div className="text-body-secondary">Aún no has cargado ningún cuestionario.</div>
            ) : (
              <div className="list-group">
                {Object.values(history.sources)
                  .slice()
                  .sort((a, b) => b.createdAt - a.createdAt)
                  .map((src) => {
                    const isAdv = isAdvancedQuestionSet(src.preguntas);
                    return (
                      <div key={src.id} className="list-group-item">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div className="min-w-0">
                            <div className="fw-semibold text-break">{src.title ?? src.fileName}</div>
                            <div className="small text-body-secondary text-break">
                              {src.fileName} · Preguntas: {src.preguntas.length}
                            </div>
                            <span className={`badge mt-1 ${isAdv ? "text-bg-primary" : "text-bg-secondary"}`}>
                              {isAdv ? "Avanzado" : "Clásico"}
                            </span>
                          </div>
                          <div className="d-flex gap-1 flex-shrink-0">
                            <button
                              type="button"
                              className="btn btn-outline-primary btn-sm"
                              onClick={() => onLoadSource(src)}
                            >
                              Cargar
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm"
                              onClick={() => onDeleteSource(src.id)}
                              title="Eliminar cuestionario guardado"
                            >
                              ×
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          <div className="col-12 col-lg-7">
            <h3 className="h6 text-uppercase text-body-secondary">Intentos</h3>
            {history.attempts.length === 0 ? (
              <div className="text-body-secondary">Aún no has completado ningún intento.</div>
            ) : (
              <div className="list-group">
                {history.attempts.map((att) => {
                  const totalQ = att.preguntas.length;
                  const summary = computeAttemptSummary(att.preguntas, att.answers);
                  const date = new Date(att.createdAt).toLocaleString();
                  const modeLabel = att.mode === "20" ? "20" : att.mode === "custom" ? `${totalQ}` : "Completo";
                  return (
                    <div key={att.id} className="list-group-item">
                      <div className="d-flex flex-wrap gap-2 align-items-start justify-content-between">
                        <div className="min-w-0">
                          <div className="fw-semibold text-break">
                            {att.fileName}{" "}
                            <span
                              className={`badge ms-1 ${
                                att.profile === "advanced" ? "text-bg-primary" : "text-bg-secondary"
                              }`}
                            >
                              {att.profile === "advanced" ? "Avanzado" : "Clásico"}
                            </span>
                          </div>
                          <div className="small text-body-secondary">
                            {date} · Modo: {modeLabel}
                          </div>
                          <div className="small text-body-secondary">
                            Correctas: {summary.fullCorrectCount}/{totalQ} · Puntaje: {summary.earnedPoints}/
                            {summary.maxPoints} · Nota: <b>{summary.notaOver20.toFixed(2)}/20</b>
                          </div>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                          <button className="btn btn-outline-primary btn-sm" onClick={() => onOpenReview(att.id)}>
                            Ver
                          </button>
                          <button className="btn btn-primary btn-sm" onClick={() => onRetake(att)}>
                            Repetir
                          </button>
                          <button
                            className="btn btn-outline-danger btn-sm"
                            onClick={() => onDeleteAttempt(att.id)}
                            title="Eliminar intento"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
