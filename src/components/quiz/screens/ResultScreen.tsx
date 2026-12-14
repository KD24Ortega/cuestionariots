import type { EvaluationProfile } from "../../../lib/quizTypes";

type Props = {
  profile: EvaluationProfile;
  correct: number;
  total: number;
  earnedPoints: number;
  maxPoints: number;
  nota: number;
  elapsedSeconds?: number;
  timedOut?: boolean;
  canRepeat: boolean;
  canReview: boolean;
  onReview: () => void;
  onRepeat: () => void;
  onSetup: () => void;
  onHistory: () => void;
  onMenu: () => void;
};

function formatDuration(secs: number): string {
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${mins}m ${String(rem).padStart(2, "0")}s`;
}

export function ResultScreen({
  profile,
  correct,
  total,
  earnedPoints,
  maxPoints,
  nota,
  elapsedSeconds,
  timedOut,
  canRepeat,
  canReview,
  onReview,
  onRepeat,
  onSetup,
  onHistory,
  onMenu
}: Props) {
  const showPointsCard = profile === "advanced" || maxPoints !== total;
  const notaColorClass = nota >= 14 ? "text-success" : nota >= 10 ? "text-warning" : "text-danger";

  return (
    <div className="card shadow-sm rounded-4">
      <div className="card-body p-3 p-sm-4">
        <h2 className="h4 mb-2">Resultado final</h2>
        <p className="text-body-secondary mb-3">
          Resumen de tu sesión. Si repites, se volverán a mezclar las preguntas/opciones.
        </p>

        {timedOut && (
          <div className="alert alert-warning py-2 small mb-3">
            Se agotó el tiempo límite; la evaluación se entregó automáticamente con tus respuestas guardadas.
          </div>
        )}

        <div className="row g-3 my-1">
          <div className={showPointsCard ? "col-12 col-md-4" : "col-12 col-md-6"}>
            <div className="p-3 border rounded bg-body-tertiary">
              <div className="text-body-secondary">Correctas completas</div>
              <div className="h4 mb-0">
                {correct} / {total}
              </div>
            </div>
          </div>

          {showPointsCard && (
            <div className="col-12 col-md-4">
              <div className="p-3 border rounded bg-body-tertiary">
                <div className="text-body-secondary">Puntaje</div>
                <div className="h4 mb-0">
                  {earnedPoints} / {maxPoints}
                </div>
              </div>
            </div>
          )}

          <div className={showPointsCard ? "col-12 col-md-4" : "col-12 col-md-6"}>
            <div className="p-3 border rounded bg-body-tertiary">
              <div className="text-body-secondary">Nota sobre 20</div>
              <div className={`h4 mb-0 ${notaColorClass}`}>{nota.toFixed(2)} / 20</div>
            </div>
          </div>
        </div>

        {elapsedSeconds !== undefined && (
          <div className="small text-body-secondary mt-2">
            Tiempo utilizado: <b>{formatDuration(elapsedSeconds)}</b>
          </div>
        )}

        <div className="d-flex flex-wrap gap-2 mt-3">
          {canReview && (
            <button className="btn btn-outline-primary" onClick={onReview}>
              Ver revisión
            </button>
          )}
          <button className="btn btn-primary" onClick={onRepeat} disabled={!canRepeat}>
            Repetir
          </button>
          <button className="btn btn-outline-secondary" onClick={onSetup}>
            Cambiar archivo / modo
          </button>
          <button className="btn btn-outline-primary" onClick={onHistory}>
            Historial
          </button>
          <button className="btn btn-outline-secondary" onClick={onMenu}>
            Menú principal
          </button>
        </div>
      </div>
    </div>
  );
}
