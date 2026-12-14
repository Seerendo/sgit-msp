/** Mini framework de casos: cada caso del PDF registra comprobaciones y termina en un estado. */
export type Status = 'CUMPLE' | 'FALLA' | 'BRECHA' | 'NO_PROBADO';

export interface CaseResult {
    id: string;
    title: string;
    status: Status;
    checks: { ok: boolean; text: string }[];
    note?: string;
    error?: string;
}

export class CaseContext {
    readonly checks: { ok: boolean; text: string }[] = [];
    gap?: string;
    skipped?: string;

    /** Comprobación: si falla, el caso queda en FALLA (salvo que se haya marcado como brecha conocida). */
    expect(ok: boolean, text: string, evidence?: unknown) {
        this.checks.push({ ok: !!ok, text: ok || evidence === undefined ? text : `${text} → ${short(evidence)}` });
        return !!ok;
    }

    /** Requisito del PDF que el sistema no implementa (verificado). */
    brecha(text: string) {
        this.gap = this.gap ? `${this.gap}; ${text}` : text;
    }

    skip(text: string) {
        this.skipped = text;
    }
}

const short = (x: unknown) => {
    const s = typeof x === 'string' ? x : JSON.stringify(x);
    return s && s.length > 220 ? `${s.slice(0, 220)}…` : s;
};

export const results: CaseResult[] = [];

export async function run(id: string, title: string, fn: (t: CaseContext) => Promise<void>) {
    const t = new CaseContext();
    let error: string | undefined;
    try {
        await fn(t);
    } catch (e: any) {
        error = e?.stack?.split('\n').slice(0, 3).join(' ') ?? String(e);
    }
    const failed = !!error || t.checks.some((c) => !c.ok);
    const status: Status = t.skipped ? 'NO_PROBADO' : failed ? 'FALLA' : t.gap ? 'BRECHA' : 'CUMPLE';
    results.push({ id, title, status, checks: t.checks, note: t.gap ?? t.skipped, error });
    const icon = { CUMPLE: '✅', FALLA: '❌', BRECHA: '🟡', NO_PROBADO: '⏭️' }[status];
    console.log(`${icon} ${id.padEnd(8)} ${title}${error ? `\n     error: ${error}` : ''}`);
    for (const c of t.checks.filter((c) => !c.ok)) console.log(`     ✗ ${c.text}`);
    if (t.gap) console.log(`     brecha: ${t.gap}`);
}
