import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { inventario, revision, segundoCicloEImportacion } from './cases/inventario.ts';
import { desactivarUsuario, seguridadAdmin } from './cases/seguridad-admin.ts';
import { consultas, traslados } from './cases/traslados-consultas.ts';
import { config } from './config.ts';
import { createContext } from './lib/context.ts';
import { RUN } from './lib/fixtures.ts';
import { results } from './lib/suite.ts';

console.log(`SGIT-MSP · validación E2E contra SGIT-MSP_V1.0.pdf · ejecución ${RUN}\n`);
const c = await createContext();

const adm = await seguridadAdmin(c);
await inventario(c);
await revision(c);
await segundoCicloEImportacion(c);
await traslados(c);
await consultas(c);
await desactivarUsuario(c, adm.temp, adm.tempId());

const count = (s: string) => results.filter((r) => r.status === s).length;
const lines = [
    `# Resultado E2E · SGIT-MSP_V1.0.pdf`,
    '',
    `Ejecución \`${RUN}\` · ${new Date().toISOString()} · API ${config.apiUrl}`,
    '',
    `✅ Cumple ${count('CUMPLE')} · 🟡 Cumple con brecha ${count('BRECHA')} · ❌ Falla ${count('FALLA')} · ⏭️ No probado ${count('NO_PROBADO')}`,
    '',
    '| Caso | Descripción | Estado | Comprobaciones | Observación |',
    '|---|---|---|---|---|',
    ...results.map((r) => {
        const icon = { CUMPLE: '✅', FALLA: '❌', BRECHA: '🟡', NO_PROBADO: '⏭️' }[r.status];
        const ok = r.checks.filter((x) => x.ok).length;
        const failed = r.checks.filter((x) => !x.ok).map((x) => `✗ ${x.text}`);
        const note = [r.error ? `error: ${r.error}` : '', ...failed, r.note ?? ''].filter(Boolean).join('<br>').replace(/\|/g, '\\|');
        return `| ${r.id} | ${r.title} | ${icon} | ${ok}/${r.checks.length} | ${note} |`;
    }),
    '',
    '## Detalle',
    '',
    ...results.flatMap((r) => [`### ${r.id} · ${r.title}`, '', ...r.checks.map((x) => `- ${x.ok ? '✅' : '❌'} ${x.text}`), ...(r.note ? [`- 🟡 ${r.note}`] : []), '']),
];
mkdirSync(dirname(config.reportFile), { recursive: true });
writeFileSync(config.reportFile, lines.join('\n'));
console.log(`\n${lines[4]}\nInforme: ${config.reportFile}`);
process.exitCode = count('FALLA') ? 1 : 0;
