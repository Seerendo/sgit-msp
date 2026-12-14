'use client';

import type { ReactNode } from 'react';

import { useContextDefinitions } from '../hooks/use-context-definitions';
import type { VersionDetail } from '../types/inventory.types';
import { displayValue } from '../utils/fields';
import { Badge, Card, DataTable } from '@/shared/components/ui';

const ANSWER: Record<string, string> = { SI: 'Sí', NO: 'No', NA: 'No aplica' };

/** Contenido completo de una versión (respuestas y registros por contexto), en solo lectura. */
export function VersionContent({ detail, extra }: { detail: VersionDetail; extra?: (context: string) => ReactNode }) {
  const { definitions } = useContextDefinitions();
  if (!definitions) return null;
  return (
    <div className="space-y-4">
      {detail.contexts.map((c) => {
        const def = definitions.find((d) => d.context === c.context);
        if (!def) return null;
        const empty = !c.answers.length && !c.items.length && !c.state?.notApplicable;
        return (
          <Card
            key={c.context}
            title={`${c.title} (${def.screen})`}
            actions={c.state?.notApplicable ? <Badge tone="amber">No aplica</Badge> : empty ? <Badge>Sin información</Badge> : null}
          >
            {c.state?.notApplicable && <p className="mb-2 text-sm text-slate-600">Justificación: {c.state.justification}</p>}
            {def.questions.length > 0 && (
              <ul className="mb-3 space-y-1 text-sm">
                {def.questions.map((q) => {
                  const a = c.answers.find((x) => x.questionCode === q.code);
                  return (
                    <li key={q.code} className="flex gap-2">
                      <span className="w-8 font-mono text-[11px] text-slate-400">{q.code}</span>
                      <span className="flex-1">{q.label}</span>
                      <strong className={a ? '' : 'text-red-600'}>{a ? ANSWER[a.answer] : 'Sin respuesta'}</strong>
                      {a?.justification && <span className="text-xs text-slate-500">({a.justification})</span>}
                    </li>
                  );
                })}
              </ul>
            )}
            {def.fields.length > 0 && c.items.length > 0 && (
              <DataTable<VersionDetail['contexts'][number]['items'][number]>
                rows={c.items}
                rowKey={(i) => i.id}
                columns={def.fields
                  .slice(0, 7)
                  .map((f) => ({ key: f.key, header: f.label, render: (i) => displayValue(f, i.attributes[f.key], c.catalogLabels) }))}
              />
            )}
            {extra?.(c.context)}
          </Card>
        );
      })}
    </div>
  );
}
