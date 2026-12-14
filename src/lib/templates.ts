export const CLASSIC_TXT_TEMPLATE = `¿Cuál es la capital de Australia?
A) Sídney
B) Melbourne
C) Canberra
D) Brisbane
ANSWER: C

¿Cuál es el planeta más grande del sistema solar?
A) Saturno
B) Júpiter
C) Neptuno
D) Urano
ANSWER: B

¿Quién pintó "La noche estrellada"?
A) Pablo Picasso
B) Claude Monet
C) Salvador Dalí
D) Vincent van Gogh
ANSWER: D
`;

export const CLASSIC_AI_PROMPT = `Convierte el siguiente material en un cuestionario en texto plano (.txt) compatible con mi aplicación.
Devuelve ÚNICAMENTE las preguntas en texto plano (sin numeración extra ni explicaciones), respetando estas reglas exactas:

1. Separa cada pregunta con una línea en blanco.
2. Primero escribe el enunciado de la pregunta.
3. Debajo escribe exactamente 4 opciones con el formato:
A) ...
B) ...
C) ...
D) ...
4. Al final de cada pregunta, escribe exactamente:
ANSWER: X
(donde X debe ser A, B, C o D).

Ejemplo exacto:
¿Cuál es el puerto por defecto de HTTP?
A) 21
B) 22
C) 80
D) 443
ANSWER: C

Material a convertir:
[PEGA AQUÍ TUS APUNTES, TEXTO O PREGUNTAS]`;

export const TXT_TEMPLATE = `# ============================================================================
# PLANTILLA DE EVALUACIÓN AVANZADA (.txt)
# ============================================================================
# INSTRUCCIONES PARA GENERACIÓN AUTOMÁTICA (HUMANO O IA):
# 1. Usa "---" en una línea aparte para separar cada pregunta.
# 2. Las líneas que empiezan con "#" (fuera de bloques \`\`\`) son comentarios.
# 3. Cabecera opcional al inicio del archivo:
#    TITLE: Nombre del examen
#    TIME_LIMIT: 40    (minutos sugeridos para el temporizador)
# 4. Tipos soportados en cada bloque (campo TYPE):
#    - TYPE: MCQ    -> Opción múltiple única (A..D, hasta F). Respuesta: ANSWER: C
#    - TYPE: MULTI  -> Múltiple respuesta (varias correctas). Respuesta: ANSWER: A, C
#                      * Opcional: PARTIAL_CREDIT: true (por defecto true)
#    - TYPE: SHORT  -> Respuesta corta o código.
#                      * Una línea: ANSWER: resp1 | resp2  (usa "|" para variantes válidas)
#                      * Varias líneas: usa ANSWER_BLOCK: ... END_ANSWER
#                      * Opcionales: CASE_SENSITIVE: false, MULTILINE: true, PLACEHOLDER: texto
#    - TYPE: MATCH  -> Emparejamiento con desplegables.
#                      * Usa líneas PAIR: Concepto => Definición
#                      * Opcional: DISTRACTOR: Opción incorrecta extra
# 5. Campos opcionales en cualquier pregunta:
#    - POINTS: 2           (por defecto es 1)
#    - EXPLANATION: ...    (retroalimentación mostrada en corrección/revisión)
# 6. Bloques de código en el enunciado: envuélvelos entre \`\`\`java y \`\`\`
# ============================================================================

TITLE: Evaluación de Ejemplo - Cultura General
TIME_LIMIT: 20

---
TYPE: MCQ
POINTS: 1
¿Cuál es el océano más extenso de la Tierra?
A) Océano Atlántico
B) Océano Índico
C) Océano Pacífico
D) Océano Ártico
ANSWER: C
EXPLANATION: El océano Pacífico cubre aproximadamente un tercio de la superficie terrestre.

---
TYPE: MULTI
POINTS: 2
¿Cuáles de los siguientes países se encuentran en América del Sur? (2 respuestas posibles)
A) Ecuador
B) Portugal
C) Perú
D) Marruecos
ANSWER: A, C
EXPLANATION: Ecuador y Perú están en América del Sur; Portugal está en Europa y Marruecos en África.

---
TYPE: SHORT
POINTS: 1
CASE_SENSITIVE: false
¿En qué año llegó el ser humano por primera vez a la Luna?
PLACEHOLDER: Ej: 1969
ANSWER: 1969
EXPLANATION: La misión Apolo 11 alunizó en julio de 1969.

---
TYPE: SHORT
POINTS: 1
CASE_SENSITIVE: false
¿Cuál es el gas más abundante en la atmósfera terrestre?
PLACEHOLDER: Escribe el nombre o símbolo
ANSWER: Nitrógeno | Nitrogeno | N2
EXPLANATION: El nitrógeno representa cerca del 78 % de la atmósfera.

---
TYPE: SHORT
POINTS: 2
MULTILINE: true
Escriba en orden las tres primeras notas de la escala musical (una por línea):

ANSWER_BLOCK:
Do
Re
Mi
END_ANSWER
EXPLANATION: La escala diatónica mayor comienza con Do, Re, Mi, Fa, Sol, La, Si.

---
TYPE: MATCH
POINTS: 2
Empareje cada obra literaria con su autor:
PAIR: Don Quijote de la Mancha => Miguel de Cervantes
PAIR: Cien años de soledad => Gabriel García Márquez
DISTRACTOR: Julio Cortázar
DISTRACTOR: Jorge Luis Borges
EXPLANATION: Cervantes publicó El Quijote en 1605 y García Márquez Cien años de soledad en 1967.
`;

export const JSON_TEMPLATE_OBJ = {
  _schemaGuide:
    "Formato compatible con CuestionarioTS (Evaluación Avanzada). Elimina o deja '_schemaGuide': no afecta la carga. Tipos válidos en 'kind': 'mcq', 'multi', 'short', 'match'.",
  title: "Evaluación de Ejemplo - Cultura General",
  timeLimitMinutes: 20,
  questions: [
    {
      kind: "mcq",
      points: 1,
      enunciado: "¿Cuál es el océano más extenso de la Tierra?",
      opciones: ["Océano Atlántico", "Océano Índico", "Océano Pacífico", "Océano Ártico"],
      respuestaCorrecta: "C",
      explanation: "El océano Pacífico es el más grande del planeta."
    },
    {
      kind: "multi",
      points: 2,
      enunciado: "¿Cuáles de los siguientes países pertenecen a América del Sur? (2 respuestas posibles)",
      opciones: ["Ecuador", "Portugal", "Perú", "Marruecos"],
      respuestasCorrectas: ["A", "C"],
      partialCredit: true,
      explanation: "Ecuador y Perú están en América del Sur; Portugal en Europa y Marruecos en África."
    },
    {
      kind: "short",
      points: 1,
      enunciado: "¿Cuál es el símbolo químico del oro en la tabla periódica?",
      acceptedAnswers: ["Au"],
      caseSensitive: false,
      placeholder: "Símbolo químico",
      explanation: "Proviene del latín aurum (Au)."
    },
    {
      kind: "short",
      points: 2,
      multiline: true,
      enunciado: "Escriba en orden las tres primeras notas de la escala musical (una por línea):",
      acceptedAnswers: ["Do\nRe\nMi"],
      caseSensitive: false,
      explanation: "Las notas musicales comienzan con Do, Re, Mi."
    },
    {
      kind: "match",
      points: 2,
      enunciado: "Empareje cada científico con su aporte principal:",
      pairs: [
        {
          prompt: "Isaac Newton",
          answer: "Ley de gravitación universal"
        },
        {
          prompt: "Marie Curie",
          answer: "Investigaciones sobre la radiactividad y descubrimiento del radio"
        }
      ],
      distractors: ["Invención de la imprenta moderna", "Teoría de la deriva continental"],
      explanation: "Newton formuló la gravitación universal y Curie fue pionera en radiactividad."
    }
  ]
};

export const JSON_TEMPLATE = JSON.stringify(JSON_TEMPLATE_OBJ, null, 2);

export const AI_PROMPT_GUIDE = `Convierte el siguiente material/examen a un archivo JSON válido para mi aplicación de cuestionarios (CuestionarioTS).
Devuelve ÚNICAMENTE el JSON (sin texto adicional) con esta estructura exacta:

{
  "title": "Título del examen",
  "timeLimitMinutes": 40,
  "questions": [
    {
      "kind": "mcq",
      "points": 1,
      "enunciado": "Texto de la pregunta (si incluye código usa bloques \`\`\`java ... \`\`\`)",
      "opciones": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "respuestaCorrecta": "A",
      "explanation": "Breve explicación opcional"
    },
    {
      "kind": "multi",
      "points": 2,
      "enunciado": "Pregunta de selección múltiple con varias respuestas correctas (2 respuestas posibles)",
      "opciones": ["Opción A", "Opción B", "Opción C", "Opción D"],
      "respuestasCorrectas": ["A", "C"],
      "partialCredit": true,
      "explanation": "Breve explicación opcional"
    },
    {
      "kind": "short",
      "points": 1,
      "multiline": false,
      "caseSensitive": false,
      "enunciado": "Pregunta de respuesta corta o completar código con \`\`\`java ... \`\`\`",
      "acceptedAnswers": ["respuesta exacta", "variante válida"],
      "explanation": "Breve explicación opcional"
    },
    {
      "kind": "match",
      "points": 2,
      "enunciado": "Empareje los conceptos:",
      "pairs": [
        { "prompt": "Concepto 1", "answer": "Definición 1" },
        { "prompt": "Concepto 2", "answer": "Definición 2" }
      ],
      "distractors": ["Distractor opcional"],
      "explanation": "Breve explicación opcional"
    }
  ]
}

Reglas:
- Usa "kind": "mcq" para selección múltiple de una sola respuesta (2 a 6 opciones, respuestaCorrecta con letra A-F).
- Usa "kind": "multi" para preguntas con varias respuestas correctas (2 a 6 opciones, respuestasCorrectas es un arreglo de letras A-F). Indica siempre en su enunciado cuántas respuestas son correctas, por ejemplo: "(2 respuestas posibles)".
- Usa "kind": "short" para completar código, anotaciones, códigos HTTP o texto corto; incluye en "acceptedAnswers" las variantes válidas. Pon "multiline": true si la respuesta esperada es un bloque de varias líneas.
- Usa "kind": "match" para preguntas de emparejar/desplegables.
- Respeta el puntaje ("points") indicado en cada pregunta si aparece; si no, usa 1.

Material a convertir:
[PEGA AQUÍ TUS PREGUNTAS, TEXTO O IMÁGENES]`;

export function downloadTextFile(filename: string, content: string, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
