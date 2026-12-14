import { computeAttemptSummary } from "../../../lib/questions";
import type { AnyQuestion, HistoryStateV3, QuizAttempt, QuizSource } from "../../../lib/quizTypes";

type Props = {
  history: HistoryStateV3<AnyQuestion>;
  onSetupClassic: () => void;
  onSetupAdvanced: () => void;
  onTryExample: () => void;
  onLoadSource: (src: QuizSource<AnyQuestion>) => void;
  onRetakeLast: (att: QuizAttempt<AnyQuestion>) => void;
  onHistory: () => void;
  onExit: () => void;
};

export function MenuScreen({
  history,
  onSetupClassic,
  onSetupAdvanced,
  onTryExample,
  onLoadSource,
  onRetakeLast,
  onHistory,
  onExit
}: Props) {
  const sourcesList = Object.values(history.sources)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt);
  const lastSource = sourcesList[0];
  const lastAttempt = history.attempts[0];
  const attemptsCount = history.attempts.length;
  const sourcesCount = sourcesList.length;

  const lastAttemptSummary = lastAttempt
    ? computeAttemptSummary(lastAttempt.preguntas, lastAttempt.answers)
    : null;

  return (
    <div className="card shadow-sm rounded-4">
      <div className="card-body p-3 p-sm-4">
        <div className="mb-3">
          <h2 className="h4 mb-1">Elige cómo practicar</h2>
          <p className="text-body-secondary mb-0 small">
            Selecciona el modo clásico rápido o el simulador de evaluación avanzada.
          </p>
        </div>

        <div className="row g-3">
          <div className="col-12 col-md-6">
            <div
              className="menu-mode-card h-100 p-3 border rounded-4 bg-body d-flex flex-column justify-content-between"
              onClick={onSetupClassic}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSetupClassic();
                }
              }}
            >
              <div>
                <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                  <h3 className="h5 mb-0">Cuestionario clásico</h3>
                  <span className="badge text-bg-secondary">Rápido</span>
                </div>
                <p className="text-body-secondary small mb-3">
                  Ideal para repasar archivos <code>.txt</code> de selección múltiple de forma directa.
                </p>
                <div className="d-flex flex-wrap gap-1 mb-3">
                  <span className="menu-chip">Opciones A–D</span>
                  <span className="menu-chip">20 o todas</span>
                  <span className="menu-chip">Inmediata / Final</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary w-100"
                onClick={(e) => {
                  e.stopPropagation();
                  onSetupClassic();
                }}
              >
                Iniciar modo clásico
              </button>
            </div>
          </div>

          <div className="col-12 col-md-6">
            <div
              className="menu-mode-card h-100 p-3 border border-primary border-opacity-50 rounded-4 bg-body d-flex flex-column justify-content-between"
              onClick={onSetupAdvanced}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSetupAdvanced();
                }
              }}
            >
              <div>
                <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                  <h3 className="h5 mb-0">Evaluación avanzada</h3>
                  <span className="badge text-bg-primary">Simulador</span>
                </div>
                <p className="text-body-secondary small mb-3">
                  Exámenes completos en <code>.txt</code> o <code>.json</code> con plantillas listas para IA.
                </p>
                <div className="d-flex flex-wrap gap-1 mb-3">
                  <span className="menu-chip">Varias respuestas</span>
                  <span className="menu-chip">Código / corta</span>
                  <span className="menu-chip">Emparejar</span>
                  <span className="menu-chip">Temporizador</span>
                  <span className="menu-chip">Puntos</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline-primary w-100"
                onClick={(e) => {
                  e.stopPropagation();
                  onSetupAdvanced();
                }}
              >
                Abrir evaluación avanzada
              </button>
            </div>
          </div>
        </div>

        {/* Quick access strip */}
        <div className="mt-3 p-3 border rounded-3 bg-body-tertiary">
          {lastAttempt && lastAttemptSummary ? (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="min-w-0">
                <div className="small text-body-secondary">Último intento</div>
                <div className="fw-semibold text-break">
                  {lastAttempt.fileName} ·{" "}
                  <span className="text-primary">{lastAttemptSummary.notaOver20.toFixed(2)} / 20</span>
                </div>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <button type="button" className="btn btn-sm btn-primary" onClick={() => onRetakeLast(lastAttempt)}>
                  Repetir último
                </button>
                {lastSource && (
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onLoadSource(lastSource)}>
                    Configurar
                  </button>
                )}
              </div>
            </div>
          ) : lastSource ? (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="min-w-0">
                <div className="small text-body-secondary">Último archivo guardado</div>
                <div className="fw-semibold text-break">
                  {lastSource.title ?? lastSource.fileName} ({lastSource.preguntas.length} preguntas)
                </div>
              </div>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => onLoadSource(lastSource)}>
                Cargar archivo
              </button>
            </div>
          ) : (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="small text-body-secondary">
                ¿Primera vez aquí? Prueba al instante una evaluación mixta con código, emparejamiento y temporizador.
              </div>
              <button type="button" className="btn btn-sm btn-outline-success flex-shrink-0" onClick={onTryExample}>
                Probar ejemplo
              </button>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-3 pt-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onHistory}>
              Historial{attemptsCount > 0 || sourcesCount > 0 ? ` (${attemptsCount})` : ""}
            </button>
            {(attemptsCount > 0 || sourcesCount > 0) && (
              <button type="button" className="btn btn-outline-success btn-sm" onClick={onTryExample}>
                Probar ejemplo
              </button>
            )}
          </div>
          <button
            type="button"
            className="btn btn-link btn-sm text-body-secondary text-decoration-none px-1"
            onClick={onExit}
          >
            Salir
          </button>
        </div>
      </div>
    </div>
  );
}
