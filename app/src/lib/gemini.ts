import { useStore } from '@/data/store';

export type Explanation = { short: string; comparison?: string; examples: { jp: string; es: string }[]; followUp?: string };

export class ExplainError extends Error {
  constructor(
    public kind: 'no-key' | 'offline' | 'failed',
    message: string,
  ) {
    super(message);
  }
}

/**
 * Explanations come from the Gemini API free tier, called from the app with the
 * learner's own key (Ajustes). Pitched at their level, in Spanish, kana only.
 */
export async function explain(highlight: string, context: string): Promise<Explanation> {
  const { geminiKey, geminiModel, level } = useStore.getState().settings;
  if (!geminiKey) throw new ExplainError('no-key', 'Añade tu clave de Gemini en Ajustes para pedir explicaciones.');
  const prompt = `Eres profesor de japonés para un hispanohablante de nivel ${level}. Explica «${highlight}» tal como aparece en la frase «${context}».
Responde SOLO con JSON: {"short": "explicación breve en español (2-3 frases)", "comparison": "diferencia con una forma o palabra parecida, si aplica", "examples": [{"jp": "ejemplo en japonés con lecturas entre llaves como {漢字|かんじ}", "es": "traducción"}], "followUp": "una pregunta corta para comprobar que lo entendí"}.
Nunca uses romaji. Máximo 3 ejemplos, con vocabulario de nivel ${level}.`;
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
      }),
    });
  } catch {
    throw new ExplainError('offline', 'Sin conexión: la explicación queda en cola.');
  }
  if (!res.ok) throw new ExplainError('failed', `Gemini respondió ${res.status}.`);
  const data = await res.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  try {
    const parsed = JSON.parse(text);
    return { short: String(parsed.short ?? ''), comparison: parsed.comparison || undefined, examples: Array.isArray(parsed.examples) ? parsed.examples : [], followUp: parsed.followUp || undefined };
  } catch {
    throw new ExplainError('failed', 'La respuesta no se pudo leer.');
  }
}

/** Retries explanations queued while offline; called when the app starts. */
export async function flushExplainQueue() {
  const { explainQueue, saveExplanation, dequeueExplanation, settings } = useStore.getState();
  if (!settings.geminiKey) return;
  for (const q of explainQueue) {
    try {
      const e = await explain(q.text, q.context);
      saveExplanation(`${q.text}::${q.context}`, e);
      dequeueExplanation(q.text, q.context);
    } catch (err) {
      if (err instanceof ExplainError && err.kind === 'offline') return;
    }
  }
}
