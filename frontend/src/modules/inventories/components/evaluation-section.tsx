'use client';

import { useEffect, useState } from 'react';

import { Alert, Button, Card, Field, Spinner, Textarea } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { cn } from '@/shared/lib/format';

import type { Answer, ContextDefinition, EvaluationData } from '../types/inventory.types';
import { ANSWER_LABEL } from '../types/inventory.types';

interface AnswerState {
  answer: Answer | '';
  justification: string;
}

type SaveBody = {
  answers: { questionCode: string; answer: Answer; justification?: string }[];
  notApplicable?: boolean;
  notApplicableJustification?: string;
};

interface SectionProps {
  unitId: string;
  definition: ContextDefinition;
  version: string;
  editable: boolean;
  allowNotApplicable: boolean;
  onSave: (body: SaveBody) => Promise<string | null>;
  onAnswersChange?: (answers: Record<string, Answer | ''>) => void;
}

/**
 * Preguntas Sí / No / No aplica del contexto (RN-06: "No aplica" exige justificación).
 * Para contextos de registros sin elementos permite declarar "No aplica" con justificación.
 */
export function EvaluationSection(props: SectionProps) {
  const { unitId, definition, version } = props;
  const { data, loading, error } = useApi<EvaluationData>(`/inventories/${unitId}/contexts/${definition.context}/evaluation`, { version });
  if (loading && !data) return <Spinner />;
  if (error) return <Alert tone="error">{error.message}</Alert>;
  if (!data) return null;
  return <EvaluationForm key={data.versionId ?? 'none'} {...props} data={data} />;
}

function initialAnswers(definition: ContextDefinition, data: EvaluationData) {
  const next: Record<string, AnswerState> = {};
  for (const q of definition.questions) {
    const a = data.answers.find((x) => x.questionCode === q.code);
    next[q.code] = { answer: a?.answer ?? '', justification: a?.justification ?? '' };
  }
  return next;
}

function EvaluationForm({ definition, editable, allowNotApplicable, onSave, onAnswersChange, data }: SectionProps & { data: EvaluationData }) {
  const [answers, setAnswers] = useState<Record<string, AnswerState>>(() => initialAnswers(definition, data));
  const [na, setNa] = useState(!!data.state?.notApplicable);
  const [naJustification, setNaJustification] = useState(data.state?.justification ?? '');
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    onAnswersChange?.(Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, v.answer])));
  }, [answers, onAnswersChange]);

  const set = (code: string, patch: Partial<AnswerState>) => setAnswers((prev) => ({ ...prev, [code]: { ...prev[code], ...patch } }));

  async function save() {
    setMessage(null);
    const missingJustification = definition.questions.find((q) => answers[q.code]?.answer === 'NA' && !answers[q.code].justification.trim());
    if (missingJustification)
      return setMessage({ tone: 'error', text: `La pregunta ${missingJustification.code} requiere justificación de "No aplica" (RN-06).` });
    if (na && !naJustification.trim()) return setMessage({ tone: 'error', text: 'Indique la justificación de "No aplica" del contexto.' });
    setSaving(true);
    const err = await onSave({
      answers: definition.questions
        .filter((q) => answers[q.code]?.answer)
        .map((q) => ({
          questionCode: q.code,
          answer: answers[q.code].answer as Answer,
          justification: answers[q.code].justification.trim() || undefined,
        })),
      ...(allowNotApplicable ? { notApplicable: na, notApplicableJustification: na ? naJustification.trim() : undefined } : {}),
    });
    setSaving(false);
    setMessage(err ? { tone: 'error', text: err } : { tone: 'success', text: 'Evaluación guardada.' });
  }

  return (
    <Card title={definition.questions.length ? 'Evaluación del contexto' : 'Declaración del contexto'}>
      <div className="space-y-4">
        {definition.questions.map((q) => {
          const a = answers[q.code] ?? { answer: '', justification: '' };
          return (
            <div key={q.code} className="rounded-md border border-slate-200 p-3">
              <p className="text-sm text-slate-800">
                <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">{q.code}</span>
                {q.label}
              </p>
              <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={q.label}>
                {(['SI', 'NO', 'NA'] as Answer[]).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    role="radio"
                    aria-checked={a.answer === opt}
                    disabled={!editable}
                    onClick={() => set(q.code, { answer: opt })}
                    className={cn(
                      'rounded-md border px-3 py-1 text-sm',
                      a.answer === opt ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                      !editable && 'cursor-not-allowed opacity-70',
                    )}
                  >
                    {ANSWER_LABEL[opt]}
                  </button>
                ))}
              </div>
              {a.answer === 'NA' && (
                <Textarea
                  className="mt-2"
                  placeholder="Justificación obligatoria de No aplica"
                  value={a.justification}
                  onChange={(e) => set(q.code, { justification: e.target.value })}
                  disabled={!editable}
                  maxLength={500}
                />
              )}
            </div>
          );
        })}

        {allowNotApplicable && (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-amber-900">
              <input type="checkbox" checked={na} onChange={(e) => setNa(e.target.checked)} disabled={!editable} />
              La unidad no dispone de elementos en este contexto (No aplica)
            </label>
            {na && (
              <Field label="Justificación" required className="mt-2">
                <Textarea value={naJustification} onChange={(e) => setNaJustification(e.target.value)} disabled={!editable} maxLength={500} />
              </Field>
            )}
          </div>
        )}

        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        {editable && (
          <div className="flex justify-end">
            <Button onClick={save} loading={saving}>
              Guardar evaluación
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
