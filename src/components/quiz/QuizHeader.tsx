import type { Theme } from "../../lib/quizTypes";

type Props = {
  showHero: boolean;
  theme: Theme;
  fileName: string | null;
  onToggleTheme: () => void;
  onHistory: () => void;
  onSetup: () => void;
  onMenu: () => void;
};

export function QuizHeader({ showHero, theme, fileName, onToggleTheme, onHistory, onSetup, onMenu }: Props) {
  if (showHero) {
    return (
      <div className="marketing-hero rounded-4 p-3 p-sm-4 p-md-5 shadow-sm mb-4">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
          <div className="d-flex align-items-center gap-3">
            <span className="hero-logo-frame flex-shrink-0">
              <img
                src="/icon.svg"
                alt="Logo CuestionarioTS"
                width={42}
                height={42}
                className="rounded-3 d-block"
              />
            </span>
            <div>
              <h1 className="display-6 fw-semibold mb-0">Cuestionario</h1>
            </div>
          </div>
          <button type="button" className="btn btn-sm btn-outline-light flex-shrink-0" onClick={onToggleTheme}>
            {theme === "dark" ? "Modo claro" : "Modo oscuro"}
          </button>
        </div>
        <p className="lead mb-0 opacity-90">Carga tu archivo y practica con corrección automática.</p>
      </div>
    );
  }

  return (
    <div className="d-flex flex-column flex-sm-row gap-2 align-items-stretch align-items-sm-center justify-content-between mb-4">
      <div className="d-flex align-items-center gap-2 min-w-0">
        <img
          src="/icon.svg"
          alt="Logo CuestionarioTS"
          width={32}
          height={32}
          className="rounded-2 flex-shrink-0"
        />
        <div className="min-w-0">
          <div className="fw-semibold">Cuestionario</div>
          <div className="text-body-secondary small text-break">
            {fileName ? (
              <>
                Archivo: <b>{fileName}</b>
              </>
            ) : (
              <>Archivo: —</>
            )}
          </div>
        </div>
      </div>
      <div className="d-flex flex-wrap gap-2">
        <button className="btn btn-outline-secondary btn-sm" onClick={onToggleTheme}>
          {theme === "dark" ? "Modo claro" : "Modo oscuro"}
        </button>
        <button className="btn btn-outline-secondary btn-sm" onClick={onHistory}>
          Historial
        </button>
        <button className="btn btn-outline-secondary btn-sm" onClick={onSetup}>
          Configuración
        </button>
        <button className="btn btn-outline-secondary btn-sm" onClick={onMenu}>
          Menú
        </button>
      </div>
    </div>
  );
}
