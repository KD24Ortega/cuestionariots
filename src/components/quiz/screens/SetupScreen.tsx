import { useState } from "react";
import type { AnyQuestion, EvaluationProfile, Mode, RevealMode } from "../../../lib/quizTypes";
import {
  AI_PROMPT_GUIDE,
  CLASSIC_AI_PROMPT,
  CLASSIC_TXT_TEMPLATE,
  JSON_TEMPLATE,
  TXT_TEMPLATE,
  downloadTextFile
} from "../../../lib/templates";

type Props = {
  profile: EvaluationProfile;
  mode: Mode;
  customCount: number;
  revealMode: RevealMode;
  useTimer: boolean;
  timeLimitMinutes: number;
  shuffleQuestions: boolean;
  fileName: string | null;
  loadedQuestions: AnyQuestion[];
  loadError: string | null;
  loadWarnings: string[];
  autoUpgradedNotice: boolean;
  hideFilePicker: boolean;
  onProfileChange: (profile: EvaluationProfile) => void;
  onModeChange: (mode: Mode) => void;
  onCustomCountChange: (count: number) => void;
  onRevealModeChange: (mode: RevealMode) => void;
  onUseTimerChange: (use: boolean) => void;
  onTimeLimitMinutesChange: (mins: number) => void;
  onShuffleQuestionsChange: (shuffle: boolean) => void;
  onFileSelected: (f: File) => void;
  onRawContentLoaded: (raw: string, virtualFileName: string) => void;
  onShowFilePicker: () => void;
  onBack: () => void;
  onHistory: () => void;
  onStart: () => void;
};

export function SetupScreen({
  profile,
  mode,
  customCount,
  revealMode,
  useTimer,
  timeLimitMinutes,
  shuffleQuestions,
  fileName,
  loadedQuestions,
  loadError,
  loadWarnings,
  autoUpgradedNotice,
  hideFilePicker,
  onProfileChange,
  onModeChange,
  onCustomCountChange,
  onRevealModeChange,
  onUseTimerChange,
  onTimeLimitMinutesChange,
  onShuffleQuestionsChange,
  onFileSelected,
  onRawContentLoaded,
  onShowFilePicker,
  onBack,
  onHistory,
  onStart
}: Props) {
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);

  const loadedCount = loadedQuestions.length;
  const hasLoaded = loadedCount > 0;

  const mcqCount = loadedQuestions.filter((q) => q.kind === "mcq").length;
  const multiCount = loadedQuestions.filter((q) => q.kind === "multi").length;
  const shortCount = loadedQuestions.filter((q) => q.kind === "short").length;
  const matchCount = loadedQuestions.filter((q) => q.kind === "match").length;
  const totalPoints = Number(loadedQuestions.reduce((acc, q) => acc + (q.points || 1), 0).toFixed(2));

  const handleCopyPrompt = async () => {
    const promptText = profile === "classic" ? CLASSIC_AI_PROMPT : AI_PROMPT_GUIDE;
    try {
      await navigator.clipboard.writeText(promptText);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2500);
    } catch {
      downloadTextFile(profile === "classic" ? "prompt-ia-clasico.txt" : "prompt-ia-evaluacion.txt", promptText);
    }
  };

  const templatesVisible = !hideFilePicker || showTemplates;

  return (
    <div className="card shadow-sm rounded-4">
      <div className="card-body p-3 p-sm-4">
        <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between mb-2">
          <h2 className="h4 mb-0">Configuración</h2>
          <div className="btn-group btn-group-sm" role="group" aria-label="Tipo de módulo">
            <input
              type="radio"
              className="btn-check"
              name="eval-profile"
              id="profile-classic"
              checked={profile === "classic"}
              onChange={() => onProfileChange("classic")}
            />
            <label className="btn btn-outline-primary" htmlFor="profile-classic">
              Modo clásico
            </label>

            <input
              type="radio"
              className="btn-check"
              name="eval-profile"
              id="profile-advanced"
              checked={profile === "advanced"}
              onChange={() => onProfileChange("advanced")}
            />
            <label className="btn btn-outline-primary" htmlFor="profile-advanced">
              Evaluación avanzada
            </label>
          </div>
        </div>

        <p className="text-body-secondary small mb-3">
          {profile === "classic" ? (
            <>
              Sube o pega tu archivo <code>.txt</code> de selección múltiple y elige cómo practicar.
            </>
          ) : (
            <>
              Carga una evaluación en <code>.txt</code> (clásico o extendido) o <code>.json</code> con opción múltiple,
              respuesta corta/código, emparejamiento, puntos y temporizador.
            </>
          )}
        </p>

        {hideFilePicker ? (
          <div className="p-3 border rounded-3 bg-body-tertiary mb-3">
            <div className="d-flex flex-wrap gap-2 align-items-center justify-content-between">
              <div className="text-body-secondary text-break">
                Archivo cargado: <b>{fileName ?? "—"}</b>
                <span className="mx-2">·</span>
                Preguntas: <b>{loadedCount}</b>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setShowTemplates((v) => !v)}
                >
                  {showTemplates ? "Ocultar plantillas" : "Plantillas / IA"}
                </button>
                <button type="button" className="btn btn-outline-primary btn-sm" onClick={onShowFilePicker}>
                  Cambiar archivo
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="mb-3">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
              <label className="form-label mb-0 fw-medium">
                {profile === "classic" ? "Archivo de preguntas (.txt)" : "Archivo de evaluación (.txt o .json)"}
              </label>
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none"
                onClick={() => setShowPasteBox((v) => !v)}
              >
                {showPasteBox
                  ? "Ocultar pegado directo"
                  : profile === "classic"
                    ? "O pegar texto"
                    : "O pegar texto / JSON"}
              </button>
            </div>
            <input
              className="form-control"
              type="file"
              accept=".txt,.json"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFileSelected(f);
              }}
            />
            <div className="form-text">
              {profile === "classic"
                ? "Formato clásico: enunciado, A)/B)/C)/D) y una línea ANSWER: X."
                : "Soporta .txt clásico, .txt extendido (TYPE: SHORT / MATCH, bloques ```código```) y .json."}
            </div>

            {showPasteBox && (
              <div className="mt-2 p-2 border rounded-3 bg-body-tertiary">
                <textarea
                  className="form-control form-control-sm quiz-code-input mb-2"
                  rows={5}
                  placeholder={
                    profile === "classic"
                      ? "Pega aquí las preguntas en formato A)/B)/C)/D) y ANSWER: X..."
                      : "Pega aquí el contenido en formato .json o .txt..."
                  }
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                <div className="d-flex justify-content-end">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={!pasteText.trim()}
                    onClick={() => {
                      const trimmed = pasteText.trim();
                      const virtualName =
                        trimmed.startsWith("{") || trimmed.startsWith("[") ? "pegado.json" : "pegado.txt";
                      onRawContentLoaded(pasteText, virtualName);
                      setShowPasteBox(false);
                    }}
                  >
                    Cargar contenido pegado
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {templatesVisible && (
          <div className="p-3 border rounded-3 bg-body-tertiary mb-3">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
              <div className="fw-semibold small">
                {profile === "classic" ? "Plantilla y guía para IA (Modo clásico)" : "Plantillas y formato compatible con IA"}
              </div>
              <span className="badge bg-body-secondary text-body border">
                {profile === "classic" ? ".txt" : ".txt / .json"}
              </span>
            </div>
            <div className="small text-body-secondary mb-2">
              {profile === "classic"
                ? "Descarga una plantilla .txt de selección múltiple o copia el prompt para generar preguntas con una IA."
                : "Descarga una plantilla autodocumentada o copia el prompt listo para dárselo a una IA junto con tu PDF o apuntes."}
            </div>
            <div className="d-flex flex-wrap gap-2">
              {profile === "classic" ? (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => downloadTextFile("plantilla-clasica.txt", CLASSIC_TXT_TEMPLATE)}
                  >
                    Plantilla .txt
                  </button>
                  <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => void handleCopyPrompt()}>
                    {copiedPrompt ? "¡Prompt copiado!" : "Copiar prompt para IA"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-success btn-sm"
                    onClick={() => onRawContentLoaded(CLASSIC_TXT_TEMPLATE, "ejemplo-clasico.txt")}
                  >
                    Cargar ejemplo
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => downloadTextFile("plantilla-evaluacion.txt", TXT_TEMPLATE)}
                  >
                    Plantilla .txt
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() =>
                      downloadTextFile("plantilla-evaluacion.json", JSON_TEMPLATE, "application/json;charset=utf-8")
                    }
                  >
                    Plantilla .json
                  </button>
                  <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => void handleCopyPrompt()}>
                    {copiedPrompt ? "¡Prompt copiado!" : "Copiar prompt para IA"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-success btn-sm"
                    onClick={() => onRawContentLoaded(JSON_TEMPLATE, "ejemplo-evaluacion.json")}
                  >
                    Cargar ejemplo
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {autoUpgradedNotice && (
          <div className="alert alert-info py-2 small mb-3">
            Se detectaron características avanzadas (respuesta corta, emparejamiento, puntos o bloques de código), por lo que
            se activó automáticamente el módulo <b>Evaluación avanzada</b>.
          </div>
        )}

        {loadError && <div className="alert alert-warning mb-3">{loadError}</div>}

        {loadWarnings.length > 0 && (
          <div className="alert alert-warning py-2 small mb-3">
            <b>Avisos al leer el archivo:</b>
            <ul className="mb-0 ps-3 mt-1">
              {loadWarnings.slice(0, 5).map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        {hasLoaded && profile === "advanced" && (
          <div className="alert alert-secondary py-2 small mb-3">
            <b>Resumen cargado:</b> {loadedCount} preguntas ({mcqCount} opción múltiple
            {multiCount > 0 ? ` · ${multiCount} múltiple respuesta` : ""} · {shortCount} respuesta corta · {matchCount}{" "}
            emparejamiento) · Puntaje base: <b>{totalPoints} pts</b>
          </div>
        )}

        <div className="mb-3">
          <label className="form-label fw-medium">Cantidad de preguntas</label>
          <div className="row g-2" role="group" aria-label="Modo">
            <div className="col-12 col-sm">
              <input
                type="radio"
                className="btn-check"
                name="modo"
                id="modo-all"
                checked={mode === "all"}
                onChange={() => onModeChange("all")}
                disabled={!hasLoaded}
              />
              <label
                className="btn btn-outline-primary w-100 h-100 d-flex align-items-center justify-content-center"
                htmlFor="modo-all"
              >
                Todo el cuestionario
              </label>
            </div>

            <div className="col-12 col-sm">
              <input
                type="radio"
                className="btn-check"
                name="modo"
                id="modo-20"
                checked={mode === "20"}
                onChange={() => onModeChange("20")}
                disabled={!hasLoaded}
              />
              <label
                className="btn btn-outline-primary w-100 h-100 d-flex align-items-center justify-content-center"
                htmlFor="modo-20"
              >
                Solo 20
              </label>
            </div>

            {profile === "advanced" && (
              <div className="col-12 col-sm">
                <input
                  type="radio"
                  className="btn-check"
                  name="modo"
                  id="modo-custom"
                  checked={mode === "custom"}
                  onChange={() => onModeChange("custom")}
                  disabled={!hasLoaded}
                />
                <label
                  className="btn btn-outline-primary w-100 h-100 d-flex align-items-center justify-content-center"
                  htmlFor="modo-custom"
                >
                  Personalizada
                </label>
              </div>
            )}
          </div>

          {profile === "advanced" && mode === "custom" && (
            <div className="mt-2 d-flex align-items-center gap-2">
              <label htmlFor="custom-count-input" className="small text-body-secondary mb-0">
                Número de preguntas:
              </label>
              <input
                id="custom-count-input"
                type="number"
                className="form-control form-control-sm"
                style={{ maxWidth: 110 }}
                min={1}
                max={Math.max(loadedCount, 1)}
                value={customCount}
                onChange={(e) => onCustomCountChange(Math.max(1, Number(e.target.value) || 1))}
                disabled={!hasLoaded}
              />
            </div>
          )}
        </div>

        <div className="mb-3">
          <label className="form-label fw-medium">Corrección</label>
          <div className="row g-2" role="group" aria-label="Corrección">
            <div className="col-12 col-sm-6">
              <input
                type="radio"
                className="btn-check"
                name="reveal"
                id="reveal-instant"
                checked={revealMode === "instant"}
                onChange={() => onRevealModeChange("instant")}
                disabled={!hasLoaded}
              />
              <label
                className="btn btn-outline-primary w-100 h-100 d-flex align-items-center justify-content-center"
                htmlFor="reveal-instant"
              >
                Inmediata (muestra la correcta)
              </label>
            </div>

            <div className="col-12 col-sm-6">
              <input
                type="radio"
                className="btn-check"
                name="reveal"
                id="reveal-final"
                checked={revealMode === "final"}
                onChange={() => onRevealModeChange("final")}
                disabled={!hasLoaded}
              />
              <label
                className="btn btn-outline-primary w-100 h-100 d-flex align-items-center justify-content-center"
                htmlFor="reveal-final"
              >
                Al final (modo examen)
              </label>
            </div>
          </div>
        </div>

        {profile === "advanced" && (
          <div className="row g-3 mb-4">
            <div className="col-12 col-md-6">
              <label className="form-label fw-medium">Temporizador</label>
              <div className="d-flex flex-wrap align-items-center gap-2">
                <div className="form-check form-switch mb-0">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="use-timer-switch"
                    checked={useTimer}
                    onChange={(e) => onUseTimerChange(e.target.checked)}
                    disabled={!hasLoaded}
                  />
                  <label className="form-check-label" htmlFor="use-timer-switch">
                    {useTimer ? "Activado" : "Sin límite"}
                  </label>
                </div>
                {useTimer && (
                  <div className="input-group input-group-sm" style={{ maxWidth: 140 }}>
                    <input
                      type="number"
                      className="form-control"
                      min={1}
                      max={300}
                      value={timeLimitMinutes}
                      onChange={(e) => onTimeLimitMinutesChange(Math.max(1, Number(e.target.value) || 1))}
                      disabled={!hasLoaded}
                    />
                    <span className="input-group-text">min</span>
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-md-6 d-flex align-items-end">
              <div className="form-check">
                <input
                  className="form-check-input"
                  type="checkbox"
                  id="shuffle-questions-check"
                  checked={shuffleQuestions}
                  onChange={(e) => onShuffleQuestionsChange(e.target.checked)}
                  disabled={!hasLoaded}
                />
                <label className="form-check-label" htmlFor="shuffle-questions-check">
                  Mezclar el orden de las preguntas
                </label>
              </div>
            </div>
          </div>
        )}

        <div className="pt-3 border-top d-flex flex-wrap gap-2 align-items-center justify-content-between">
          <div className="text-body-secondary small text-break">
            {fileName ? (
              <>
                Listo: <b>{fileName}</b> · Preguntas: <b>{loadedCount}</b>
              </>
            ) : (
              <>Aún no has cargado un archivo.</>
            )}
          </div>

          <div className="d-flex flex-wrap gap-2">
            <button className="btn btn-outline-secondary" onClick={onBack}>
              Volver
            </button>
            <button className="btn btn-outline-primary" onClick={onHistory}>
              Historial
            </button>
            <button className="btn btn-primary px-4" onClick={onStart} disabled={!hasLoaded}>
              Empezar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
