import {
  ALL_LABELS,
  type AnyQuestion,
  type ClassicLabel,
  type Label,
  type MatchPair,
  type MatchQuestion,
  type McqQuestion,
  type MultiQuestion,
  type ParseEvaluationResult,
  type QuestionAnswer,
  type ShortQuestion
} from "./quizTypes";

export type Pregunta = {
  enunciado: string;
  opciones: [string, string, string, string];
  respuestaCorrecta: ClassicLabel;
};

const isClassicOptionLine = (s: string) => /^[ABCD]\)\s?/.test(s.trim());
const isExtendedOptionLine = (s: string) => /^[ABCDEF]\)\s?/.test(s.trim());
const optionText = (s: string) => s.trim().slice(2).trim();

/**
 * Classic parser preserved for 100% compatibility with existing A)/B)/C)/D) + ANSWER: X files.
 */
export function parsePreguntas(txt: string): Pregunta[] {
  const lines = txt.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").split("\n");
  const preguntas: Pregunta[] = [];

  let i = 0;
  while (i < lines.length) {
    while (i < lines.length && lines[i]!.trim() === "") i++;
    if (i >= lines.length) break;

    const enunciadoLines: string[] = [];
    let inFence = false;
    while (i < lines.length) {
      const line = lines[i]!;
      if (line.trim().startsWith("```")) inFence = !inFence;
      if (!inFence && isClassicOptionLine(line)) break;
      enunciadoLines.push(line);
      i++;
    }
    const enunciado = enunciadoLines.join("\n").trim();
    if (!enunciado) continue;

    const opts: string[] = [];
    for (let k = 0; k < 4; k++) {
      if (i >= lines.length || !isClassicOptionLine(lines[i]!)) {
        while (i < lines.length && lines[i]!.trim() !== "") i++;
        opts.length = 0;
        break;
      }
      opts.push(optionText(lines[i]!));
      i++;
    }
    if (opts.length !== 4) continue;

    while (i < lines.length && lines[i]!.trim() === "") i++;
    if (i >= lines.length) break;
    const ansLine = lines[i]!.trim();
    i++;

    const m = /^ANSWER:\s*([ABCD])\s*$/.exec(ansLine);
    if (!m) continue;

    preguntas.push({
      enunciado,
      opciones: [opts[0]!, opts[1]!, opts[2]!, opts[3]!],
      respuestaCorrecta: m[1] as ClassicLabel
    });
  }

  return preguntas;
}

export function classicToAnyQuestion(p: Pregunta): McqQuestion {
  return {
    kind: "mcq",
    enunciado: p.enunciado,
    opciones: [...p.opciones],
    respuestaCorrecta: p.respuestaCorrecta,
    points: 1
  };
}

export function isAdvancedQuestionSet(questions: AnyQuestion[]): boolean {
  return questions.some(
    (q) =>
      q.kind !== "mcq" ||
      q.points !== 1 ||
      q.opciones.length !== 4 ||
      Boolean(q.explanation) ||
      q.enunciado.includes("```")
  );
}

function parseBool(val: string): boolean {
  const norm = val.trim().toLowerCase();
  return norm === "true" || norm === "1" || norm === "si" || norm === "sí" || norm === "yes";
}

function parsePoints(raw: unknown, fallback = 1): number {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return raw;
  if (typeof raw === "string") {
    const n = Number(raw.trim().replace(",", "."));
    if (Number.isFinite(n) && n > 0) return n;
  }
  return fallback;
}

function splitBlocksBySeparator(lines: string[]): {
  headerLines: string[];
  blocks: string[][];
  usedSeparator: boolean;
} {
  let inFence = false;
  let hasSeparator = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) inFence = !inFence;
    else if (!inFence && /^---+$/.test(trimmed)) {
      hasSeparator = true;
      break;
    }
  }

  if (!hasSeparator) {
    return { headerLines: [], blocks: [], usedSeparator: false };
  }

  inFence = false;
  const segments: string[][] = [[]];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      segments[segments.length - 1]!.push(line);
      continue;
    }
    if (!inFence && /^---+$/.test(trimmed)) {
      segments.push([]);
      continue;
    }
    if (!inFence && trimmed.startsWith("#")) {
      continue;
    }
    segments[segments.length - 1]!.push(line);
  }

  const nonEmpty = segments.filter((seg) => seg.some((l) => l.trim() !== ""));
  if (!nonEmpty.length) return { headerLines: [], blocks: [], usedSeparator: true };

  // Check if first segment is purely file-level metadata (TITLE / TIME_LIMIT)
  const first = nonEmpty[0]!;
  const isPureHeader = first.every((l) => {
    const t = l.trim();
    return t === "" || /^(TITLE|TIME_LIMIT|TIMELIMIT):/i.test(t);
  });

  if (isPureHeader) {
    return { headerLines: first, blocks: nonEmpty.slice(1), usedSeparator: true };
  }
  return { headerLines: [], blocks: nonEmpty, usedSeparator: true };
}

function parseMultiLabelsFromText(raw: string, validLabels: readonly Label[]): Label[] {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return [];
  const tokens = cleaned.includes(",") || cleaned.includes("|") || cleaned.includes(" ")
    ? cleaned.split(/[\s,|]+/).filter(Boolean)
    : cleaned.split("");
  const unique: Label[] = [];
  for (const tok of tokens) {
    if (validLabels.includes(tok as Label) && !unique.includes(tok as Label)) {
      unique.push(tok as Label);
    }
  }
  return unique;
}

function parseExtendedBlock(blockLines: string[], blockIndex: number, warnings: string[]): AnyQuestion | null {
  let explicitType: "mcq" | "multi" | "short" | "match" | null = null;
  let points = 1;
  let caseSensitive = false;
  let multiline = false;
  let partialCredit = true;
  let placeholder: string | undefined;
  let explanation: string | undefined;

  const enunciadoLines: string[] = [];
  const options: Array<{ label: Label; text: string }> = [];
  const pairs: MatchPair[] = [];
  const distractors: string[] = [];
  const rawAnswers: string[] = [];

  let inFence = false;
  let i = 0;

  while (i < blockLines.length) {
    const line = blockLines[i]!;
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      enunciadoLines.push(line);
      i++;
      continue;
    }

    if (inFence) {
      enunciadoLines.push(line);
      i++;
      continue;
    }

    if (trimmed.startsWith("#")) {
      i++;
      continue;
    }

    const typeMatch = /^TYPE:\s*(.+)$/i.exec(trimmed);
    if (typeMatch) {
      const val = typeMatch[1]!.trim().toUpperCase();
      if (val === "MCQ" || val === "MULTIPLE" || val === "OPCION_MULTIPLE") explicitType = "mcq";
      else if (val === "MULTI" || val === "MULTI_SELECT" || val === "CHECKBOX" || val === "MULTIPLE_RESPUESTA") {
        explicitType = "multi";
      } else if (val === "SHORT" || val === "TEXT" || val === "CODE" || val === "CORTA") explicitType = "short";
      else if (val === "MATCH" || val === "MATCHING" || val === "EMPAREJAR") explicitType = "match";
      i++;
      continue;
    }

    const pcMatch = /^PARTIAL_CREDIT:\s*(.+)$/i.exec(trimmed);
    if (pcMatch) {
      partialCredit = parseBool(pcMatch[1]!);
      i++;
      continue;
    }

    const ptsMatch = /^POINTS:\s*(.+)$/i.exec(trimmed);
    if (ptsMatch) {
      points = parsePoints(ptsMatch[1], 1);
      i++;
      continue;
    }

    const csMatch = /^CASE_SENSITIVE:\s*(.+)$/i.exec(trimmed);
    if (csMatch) {
      caseSensitive = parseBool(csMatch[1]!);
      i++;
      continue;
    }

    const mlMatch = /^MULTILINE:\s*(.+)$/i.exec(trimmed);
    if (mlMatch) {
      multiline = parseBool(mlMatch[1]!);
      i++;
      continue;
    }

    const phMatch = /^PLACEHOLDER:\s*(.+)$/i.exec(trimmed);
    if (phMatch) {
      placeholder = phMatch[1]!.trim();
      i++;
      continue;
    }

    const expMatch = /^EXPLANATION:\s*(.+)$/i.exec(trimmed);
    if (expMatch) {
      explanation = expMatch[1]!.trim();
      i++;
      continue;
    }

    const pairMatch = /^PAIR:\s*(.+?)\s*(?:=>|->)\s*(.+)$/i.exec(trimmed);
    if (pairMatch) {
      pairs.push({ prompt: pairMatch[1]!.trim(), answer: pairMatch[2]!.trim() });
      i++;
      continue;
    }

    const distMatch = /^DISTRACTOR:\s*(.+)$/i.exec(trimmed);
    if (distMatch) {
      distractors.push(distMatch[1]!.trim());
      i++;
      continue;
    }

    if (/^ANSWER_BLOCK:\s*$/i.test(trimmed)) {
      i++;
      const ansBlockLines: string[] = [];
      while (i < blockLines.length && !/^END_ANSWER\s*$/i.test(blockLines[i]!.trim())) {
        ansBlockLines.push(blockLines[i]!);
        i++;
      }
      if (i < blockLines.length && /^END_ANSWER\s*$/i.test(blockLines[i]!.trim())) i++;
      const blockText = ansBlockLines.join("\n").trim();
      if (blockText) {
        rawAnswers.push(blockText);
        if (ansBlockLines.length > 1) multiline = true;
      }
      continue;
    }

    const ansMatch = /^ANSWER:\s*(.+)$/i.exec(trimmed);
    if (ansMatch) {
      rawAnswers.push(ansMatch[1]!.trim());
      i++;
      continue;
    }

    if (isExtendedOptionLine(line)) {
      const label = trimmed[0] as Label;
      options.push({ label, text: optionText(line) });
      i++;
      continue;
    }

    enunciadoLines.push(line);
    i++;
  }

  const enunciado = enunciadoLines.join("\n").trim();
  if (!enunciado) return null;

  const detectedType: "mcq" | "multi" | "short" | "match" =
    explicitType ??
    (pairs.length > 0
      ? "match"
      : options.length >= 2
        ? parseMultiLabelsFromText(rawAnswers[0] ?? "", ALL_LABELS.slice(0, options.length)).length > 1
          ? "multi"
          : "mcq"
        : "short");

  if (detectedType === "match") {
    if (pairs.length === 0) {
      warnings.push(`Bloque ${blockIndex + 1}: pregunta MATCH sin líneas PAIR:.`);
      return null;
    }
    const q: MatchQuestion = {
      kind: "match",
      enunciado,
      pairs,
      distractors: distractors.length ? distractors : undefined,
      points,
      explanation
    };
    return q;
  }

  if (detectedType === "short") {
    const acceptedAnswers = rawAnswers
      .flatMap((raw) => (raw.includes("\n") ? [raw] : raw.split("|").map((s) => s.trim())))
      .filter((s) => s.length > 0);
    if (!acceptedAnswers.length) {
      warnings.push(`Bloque ${blockIndex + 1}: pregunta SHORT sin ANSWER:.`);
      return null;
    }
    const q: ShortQuestion = {
      kind: "short",
      enunciado,
      acceptedAnswers,
      multiline: multiline || acceptedAnswers.some((a) => a.includes("\n")),
      caseSensitive,
      normalizeWhitespace: true,
      placeholder,
      points,
      explanation
    };
    return q;
  }

  if (options.length < 2 || options.length > ALL_LABELS.length) {
    warnings.push(`Bloque ${blockIndex + 1}: opción múltiple requiere entre 2 y 6 opciones.`);
    return null;
  }

  const validLabels = ALL_LABELS.slice(0, options.length);

  if (detectedType === "multi") {
    const labels = parseMultiLabelsFromText(rawAnswers.join(","), validLabels);
    if (!labels.length) {
      warnings.push(`Bloque ${blockIndex + 1}: pregunta MULTI sin respuestas válidas en ANSWER:.`);
      return null;
    }
    const q: MultiQuestion = {
      kind: "multi",
      enunciado,
      opciones: options.map((o) => o.text),
      respuestasCorrectas: labels,
      partialCredit,
      points,
      explanation
    };
    return q;
  }

  const ansLetter = rawAnswers[0]?.trim().toUpperCase();
  if (!ansLetter || !validLabels.includes(ansLetter as Label)) {
    warnings.push(`Bloque ${blockIndex + 1}: respuesta MCQ inválida (${ansLetter ?? "vacía"}).`);
    return null;
  }

  const q: McqQuestion = {
    kind: "mcq",
    enunciado,
    opciones: options.map((o) => o.text),
    respuestaCorrecta: ansLetter as Label,
    points,
    explanation
  };
  return q;
}

function parseJsonEvaluation(txt: string): ParseEvaluationResult {
  const warnings: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(txt.replace(/^\uFEFF/, ""));
  } catch {
    return { questions: [], warnings: ["El archivo JSON no tiene una sintaxis válida."] };
  }

  let title: string | undefined;
  let suggestedTimeLimitMinutes: number | undefined;
  let rawItems: unknown[] = [];

  if (Array.isArray(parsed)) {
    rawItems = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (typeof obj.title === "string" && obj.title.trim()) title = obj.title.trim();
    if (typeof obj.timeLimitMinutes === "number" && obj.timeLimitMinutes > 0) {
      suggestedTimeLimitMinutes = Math.round(obj.timeLimitMinutes);
    }
    if (Array.isArray(obj.questions)) rawItems = obj.questions;
    else if (Array.isArray(obj.preguntas)) rawItems = obj.preguntas;
    else {
      return { questions: [], warnings: ["El JSON debe ser un arreglo o contener la propiedad 'questions'."] };
    }
  } else {
    return { questions: [], warnings: ["Estructura JSON no reconocida."] };
  }

  const questions: AnyQuestion[] = [];

  rawItems.forEach((item, idx) => {
    if (!item || typeof item !== "object") {
      warnings.push(`Pregunta ${idx + 1}: elemento inválido.`);
      return;
    }
    const obj = item as Record<string, unknown>;
    const enunciadoRaw = obj.enunciado ?? obj.question ?? obj.prompt ?? obj.text;
    const enunciado = typeof enunciadoRaw === "string" ? enunciadoRaw.trim() : "";
    if (!enunciado) {
      warnings.push(`Pregunta ${idx + 1}: falta 'enunciado' o 'question'.`);
      return;
    }

    const points = parsePoints(obj.points ?? obj.puntos ?? obj.score, 1);
    const explanationRaw = obj.explanation ?? obj.explicacion ?? obj.feedback;
    const explanation = typeof explanationRaw === "string" && explanationRaw.trim() ? explanationRaw.trim() : undefined;

    const rawKind = String(obj.kind ?? obj.type ?? obj.tipo ?? "").trim().toLowerCase();
    const rawPairs = obj.pairs ?? obj.pares;
    const rawOpts = obj.opciones ?? obj.options ?? obj.choices;

    let kind: "mcq" | "multi" | "short" | "match" = "mcq";
    if (["short", "short_answer", "text", "code", "respuesta_corta"].includes(rawKind)) kind = "short";
    else if (["match", "matching", "emparejamiento", "emparejar"].includes(rawKind)) kind = "match";
    else if (
      ["multi", "multi_select", "multiple_select", "multiple_answers", "checkbox", "multiple_respuesta"].includes(
        rawKind
      )
    ) {
      kind = "multi";
    } else if (["mcq", "multiple_choice", "opcion_multiple", "multiple"].includes(rawKind)) kind = "mcq";
    else if (rawPairs) kind = "match";
    else if (Array.isArray(rawOpts)) {
      const multiField = obj.respuestasCorrectas ?? obj.correctAnswers;
      kind = Array.isArray(multiField) ? "multi" : "mcq";
    } else kind = "short";

    if (kind === "match") {
      const pairs: MatchPair[] = [];
      if (Array.isArray(rawPairs)) {
        for (const p of rawPairs) {
          if (Array.isArray(p) && p.length >= 2) {
            pairs.push({ prompt: String(p[0]).trim(), answer: String(p[1]).trim() });
          } else if (p && typeof p === "object") {
            const po = p as Record<string, unknown>;
            const left = po.prompt ?? po.left ?? po.term ?? po.concepto;
            const right = po.answer ?? po.right ?? po.definition ?? po.definicion;
            if (typeof left === "string" && typeof right === "string") {
              pairs.push({ prompt: left.trim(), answer: right.trim() });
            }
          }
        }
      } else if (rawPairs && typeof rawPairs === "object") {
        for (const [k, v] of Object.entries(rawPairs as Record<string, unknown>)) {
          if (typeof v === "string") pairs.push({ prompt: k.trim(), answer: v.trim() });
        }
      }

      if (!pairs.length) {
        warnings.push(`Pregunta ${idx + 1} (match): faltan pares válidos en 'pairs'.`);
        return;
      }

      const rawDist = obj.distractors ?? obj.distractores;
      const distractors = Array.isArray(rawDist)
        ? rawDist.map((d) => String(d).trim()).filter(Boolean)
        : undefined;

      questions.push({
        kind: "match",
        enunciado,
        pairs,
        distractors: distractors?.length ? distractors : undefined,
        points,
        explanation
      });
      return;
    }

    if (kind === "short") {
      const rawAccepted = obj.acceptedAnswers ?? obj.answers ?? obj.respuestas ?? obj.answer ?? obj.respuesta;
      let acceptedAnswers: string[] = [];
      if (Array.isArray(rawAccepted)) {
        acceptedAnswers = rawAccepted.map((a) => String(a).trim()).filter(Boolean);
      } else if (typeof rawAccepted === "string" && rawAccepted.trim()) {
        acceptedAnswers = [rawAccepted.trim()];
      } else if (typeof rawAccepted === "number") {
        acceptedAnswers = [String(rawAccepted)];
      }

      if (!acceptedAnswers.length) {
        warnings.push(`Pregunta ${idx + 1} (short): falta 'acceptedAnswers' o 'answer'.`);
        return;
      }

      const multiline =
        typeof obj.multiline === "boolean"
          ? obj.multiline
          : acceptedAnswers.some((a) => a.includes("\n"));

      questions.push({
        kind: "short",
        enunciado,
        acceptedAnswers,
        multiline,
        caseSensitive: typeof obj.caseSensitive === "boolean" ? obj.caseSensitive : false,
        normalizeWhitespace: typeof obj.normalizeWhitespace === "boolean" ? obj.normalizeWhitespace : true,
        placeholder: typeof obj.placeholder === "string" ? obj.placeholder : undefined,
        points,
        explanation
      });
      return;
    }

    if (!Array.isArray(rawOpts) || rawOpts.length < 2 || rawOpts.length > ALL_LABELS.length) {
      warnings.push(`Pregunta ${idx + 1} (mcq): 'options'/'opciones' debe tener entre 2 y 6 elementos.`);
      return;
    }
    const opciones = rawOpts.map((o) => String(o).trim());
    const validSlice = ALL_LABELS.slice(0, opciones.length);

    if (kind === "multi") {
      const rawMulti =
        obj.respuestasCorrectas ?? obj.correctAnswers ?? obj.acceptedAnswers ?? obj.answers ?? obj.answer ?? obj.correct;
      const resolvedLabels: Label[] = [];

      const pushLabel = (val: unknown) => {
        if (typeof val === "number" && Number.isInteger(val) && val >= 0 && val < opciones.length) {
          const lab = ALL_LABELS[val]!;
          if (!resolvedLabels.includes(lab)) resolvedLabels.push(lab);
        } else if (typeof val === "string") {
          const upper = val.trim().toUpperCase();
          if (validSlice.includes(upper as Label)) {
            if (!resolvedLabels.includes(upper as Label)) resolvedLabels.push(upper as Label);
          } else {
            const matchIdx = opciones.findIndex((o) => o.toLowerCase() === val.trim().toLowerCase());
            if (matchIdx >= 0) {
              const lab = ALL_LABELS[matchIdx]!;
              if (!resolvedLabels.includes(lab)) resolvedLabels.push(lab);
            }
          }
        }
      };

      if (Array.isArray(rawMulti)) {
        rawMulti.forEach(pushLabel);
      } else if (typeof rawMulti === "string") {
        const parsedLabs = parseMultiLabelsFromText(rawMulti, validSlice);
        if (parsedLabs.length) {
          parsedLabs.forEach((l) => pushLabel(l));
        } else {
          rawMulti.split(/[|,]/).forEach((part) => pushLabel(part));
        }
      }

      if (!resolvedLabels.length) {
        warnings.push(`Pregunta ${idx + 1} (multi): faltan respuestas correctas válidas.`);
        return;
      }

      questions.push({
        kind: "multi",
        enunciado,
        opciones,
        respuestasCorrectas: resolvedLabels,
        partialCredit: typeof obj.partialCredit === "boolean" ? obj.partialCredit : true,
        points,
        explanation
      });
      return;
    }

    const rawAns = obj.respuestaCorrecta ?? obj.answer ?? obj.correct;
    let resolvedLabel: Label | null = null;
    if (typeof rawAns === "number" && Number.isInteger(rawAns) && rawAns >= 0 && rawAns < opciones.length) {
      resolvedLabel = ALL_LABELS[rawAns]!;
    } else if (typeof rawAns === "string") {
      const upper = rawAns.trim().toUpperCase();
      if (validSlice.includes(upper as Label)) {
        resolvedLabel = upper as Label;
      } else {
        const matchIdx = opciones.findIndex((o) => o.toLowerCase() === rawAns.trim().toLowerCase());
        if (matchIdx >= 0) resolvedLabel = ALL_LABELS[matchIdx]!;
      }
    }

    if (!resolvedLabel) {
      warnings.push(`Pregunta ${idx + 1} (mcq): respuesta correcta inválida.`);
      return;
    }

    questions.push({
      kind: "mcq",
      enunciado,
      opciones,
      respuestaCorrecta: resolvedLabel,
      points,
      explanation
    });
  });

  return { questions, title, suggestedTimeLimitMinutes, warnings };
}

/**
 * Unified parser supporting classic .txt, extended .txt (with --- / TYPE / PAIR / code blocks), and .json.
 */
export function parseEvaluationContent(raw: string, fileName?: string): ParseEvaluationResult {
  const clean = raw.replace(/^\uFEFF/, "");
  const trimmed = clean.trim();
  const isJsonFile = Boolean(fileName?.toLowerCase().endsWith(".json"));
  const looksLikeJson = isJsonFile || trimmed.startsWith("{") || trimmed.startsWith("[");

  if (looksLikeJson) {
    return parseJsonEvaluation(clean);
  }

  const lines = clean.replace(/\r\n/g, "\n").split("\n");
  const warnings: string[] = [];
  const { headerLines, blocks, usedSeparator } = splitBlocksBySeparator(lines);

  if (usedSeparator) {
    let title: string | undefined;
    let suggestedTimeLimitMinutes: number | undefined;

    for (const h of headerLines) {
      const tMatch = /^TITLE:\s*(.+)$/i.exec(h.trim());
      if (tMatch) title = tMatch[1]!.trim();
      const timeMatch = /^(?:TIME_LIMIT|TIMELIMIT):\s*(\d+)\s*$/i.exec(h.trim());
      if (timeMatch) {
        const mins = Number(timeMatch[1]);
        if (mins > 0) suggestedTimeLimitMinutes = mins;
      }
    }

    const questions: AnyQuestion[] = [];
    blocks.forEach((b, idx) => {
      const q = parseExtendedBlock(b, idx, warnings);
      if (q) questions.push(q);
    });

    return { questions, title, suggestedTimeLimitMinutes, warnings };
  }

  // Fallback: classic A)/B)/C)/D) + ANSWER: X format
  const classic = parsePreguntas(clean);
  return {
    questions: classic.map(classicToAnyQuestion),
    warnings
  };
}

export function normalizeAnswerText(
  input: string,
  caseSensitive = false,
  normalizeWhitespace = true
): string {
  let out = input.trim();
  if (normalizeWhitespace) {
    out = out.replace(/\s+/g, " ");
  }
  if (!caseSensitive) {
    out = out.toLowerCase();
  }
  return out;
}

export function evaluateShortAnswer(q: ShortQuestion, response: string): boolean {
  const normUser = normalizeAnswerText(response, q.caseSensitive ?? false, q.normalizeWhitespace ?? true);
  if (!normUser) return false;
  return q.acceptedAnswers.some(
    (ans) => normalizeAnswerText(ans, q.caseSensitive ?? false, q.normalizeWhitespace ?? true) === normUser
  );
}

export function evaluateMatchAnswer(
  q: MatchQuestion,
  selections: Array<string | null>
): {
  pairResults: Array<{ prompt: string; selected: string | null; expected: string; isCorrect: boolean }>;
  correctPairs: number;
  totalPairs: number;
} {
  let correctPairs = 0;
  const pairResults = q.pairs.map((pair, idx) => {
    const selected = selections[idx] ?? null;
    const isCorrect = selected !== null && selected === pair.answer;
    if (isCorrect) correctPairs++;
    return {
      prompt: pair.prompt,
      selected,
      expected: pair.answer,
      isCorrect
    };
  });
  return { pairResults, correctPairs, totalPairs: q.pairs.length };
}

export function evaluateMultiAnswer(
  q: MultiQuestion,
  selected: Label[]
): { earnedRatio: number; isFullCorrect: boolean; isPartial: boolean } {
  const uniqueSelected = Array.from(new Set(selected));
  const correctSet = new Set(q.respuestasCorrectas);
  if (correctSet.size === 0 || uniqueSelected.length === 0) {
    return { earnedRatio: 0, isFullCorrect: false, isPartial: false };
  }

  let rightSelected = 0;
  let wrongSelected = 0;
  for (const lab of uniqueSelected) {
    if (correctSet.has(lab)) rightSelected++;
    else wrongSelected++;
  }

  const isFullCorrect = rightSelected === correctSet.size && wrongSelected === 0;
  if (isFullCorrect) {
    return { earnedRatio: 1, isFullCorrect: true, isPartial: false };
  }

  if (q.partialCredit === false) {
    return { earnedRatio: 0, isFullCorrect: false, isPartial: false };
  }

  const rawRatio = Math.max(0, (rightSelected - wrongSelected) / correctSet.size);
  return {
    earnedRatio: rawRatio,
    isFullCorrect: false,
    isPartial: rawRatio > 0
  };
}

export function isAnswerFilled(ans: QuestionAnswer | undefined): boolean {
  if (!ans) return false;
  if (ans.kind === "mcq") return ans.selected !== null;
  if (ans.kind === "multi") return ans.selected.length > 0;
  if (ans.kind === "short") return ans.response.trim().length > 0;
  return ans.selections.some((s) => s !== null && s !== "");
}

export function computeQuestionScore(
  q: AnyQuestion,
  answer: QuestionAnswer | undefined
): { earned: number; max: number; isFullCorrect: boolean; isPartial: boolean; isAnswered: boolean } {
  const max = q.points || 1;
  if (!answer) {
    return { earned: 0, max, isFullCorrect: false, isPartial: false, isAnswered: false };
  }

  if (q.kind === "mcq") {
    const selected = answer.kind === "mcq" ? answer.selected : null;
    const isAnswered = selected !== null;
    const isFullCorrect = isAnswered && selected === q.respuestaCorrecta;
    return {
      earned: isFullCorrect ? max : 0,
      max,
      isFullCorrect,
      isPartial: false,
      isAnswered
    };
  }

  if (q.kind === "multi") {
    const selected = answer.kind === "multi" ? answer.selected : [];
    const isAnswered = selected.length > 0;
    const { earnedRatio, isFullCorrect, isPartial } = evaluateMultiAnswer(q, selected);
    return {
      earned: Number((earnedRatio * max).toFixed(2)),
      max,
      isFullCorrect,
      isPartial,
      isAnswered
    };
  }

  if (q.kind === "short") {
    const response = answer.kind === "short" ? answer.response : "";
    const isAnswered = response.trim().length > 0;
    const isFullCorrect =
      answer.kind === "short"
        ? answer.manualOverride !== undefined
          ? answer.manualOverride
          : evaluateShortAnswer(q, response)
        : false;
    return {
      earned: isFullCorrect ? max : 0,
      max,
      isFullCorrect,
      isPartial: false,
      isAnswered
    };
  }

  const selections = answer.kind === "match" ? answer.selections : [];
  const isAnswered = selections.some((s) => s !== null && s !== "");
  const { correctPairs, totalPairs } = evaluateMatchAnswer(q, selections);
  const ratio = totalPairs > 0 ? correctPairs / totalPairs : 0;
  const earned = Number((ratio * max).toFixed(2));
  const isFullCorrect = totalPairs > 0 && correctPairs === totalPairs;
  const isPartial = !isFullCorrect && correctPairs > 0;
  return { earned, max, isFullCorrect, isPartial, isAnswered };
}

export function computeAttemptSummary(questions: AnyQuestion[], answers: QuestionAnswer[]): {
  earnedPoints: number;
  maxPoints: number;
  fullCorrectCount: number;
  notaOver20: number;
} {
  let earnedPoints = 0;
  let maxPoints = 0;
  let fullCorrectCount = 0;

  for (let i = 0; i < questions.length; i++) {
    const q = questions[i]!;
    const score = computeQuestionScore(q, answers[i]);
    earnedPoints += score.earned;
    maxPoints += score.max;
    if (score.isFullCorrect) fullCorrectCount++;
  }

  earnedPoints = Number(earnedPoints.toFixed(2));
  maxPoints = Number(maxPoints.toFixed(2));
  const notaOver20 = maxPoints > 0 ? (earnedPoints / maxPoints) * 20 : 0;

  return { earnedPoints, maxPoints, fullCorrectCount, notaOver20 };
}
