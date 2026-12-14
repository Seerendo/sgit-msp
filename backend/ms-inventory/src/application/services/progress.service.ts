import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { EvaluationAnswer, INVENTORY_CONTEXTS, InventoryContext } from 'lib/shared/constants';

import { ContextStateORM, EquipmentRecordORM, EvaluationAnswerORM, InternetLinkORM, LanAggregateORM } from '../../infrastructure/dbal/entities';
import { CatalogProxy } from '../../infrastructure/proxies/catalog.proxy';
import { catalogIdsOf, requiredStatus } from '../helpers/attributes';

export interface ContextProgress {
    context: InventoryContext;
    title: string;
    screen: string;
    enabled: boolean;
    required: number;
    completed: number;
    progress: number;
    records: number;
    notApplicable: boolean;
    pending: string[];
}

/** RN-07: Avance = obligatorios aplicables completos / total obligatorio aplicable, con pendientes. */
@Injectable()
export class ProgressService {
    constructor(
        @InjectRepository(EvaluationAnswerORM) private readonly answers: Repository<EvaluationAnswerORM>,
        @InjectRepository(ContextStateORM) private readonly states: Repository<ContextStateORM>,
        @InjectRepository(EquipmentRecordORM) private readonly records: Repository<EquipmentRecordORM>,
        @InjectRepository(LanAggregateORM) private readonly lans: Repository<LanAggregateORM>,
        @InjectRepository(InternetLinkORM) private readonly links: Repository<InternetLinkORM>,
        private readonly catalog: CatalogProxy,
    ) {}

    async compute(versionId: string, enabledContexts: InventoryContext[]) {
        const [answers, states, records, lans, links] = await Promise.all([
            this.answers.findBy({ versionId }),
            this.states.findBy({ versionId }),
            this.records.find({ where: { versionId }, relations: { equipment: true } }),
            this.lans.findBy({ versionId }),
            this.links.findBy({ versionId }),
        ]);

        const allIds = INVENTORY_CONTEXTS.flatMap((def) => {
            const rows =
                def.context === InventoryContext.RED_LAN
                    ? lans
                    : def.context === InventoryContext.SERVICIOS_INTERNET
                      ? links
                      : records.filter((r) => r.context === def.context);
            return rows.flatMap((r) => catalogIdsOf(def, r.attributes));
        });
        const names = await this.catalog.itemsByIds(allIds);

        const contexts: ContextProgress[] = INVENTORY_CONTEXTS.map((def) => {
            const enabled = enabledContexts.includes(def.context);
            const state = states.find((s) => s.context === def.context);
            const pending: string[] = [];
            let required = 0;
            let completed = 0;

            for (const q of def.questions) {
                required++;
                const a = answers.find((x) => x.questionCode === q.code);
                if (a && (a.answer !== EvaluationAnswer.NA || a.justification)) completed++;
                else pending.push(a ? `${q.code}: falta justificación de "No aplica"` : `${q.code}: ${q.label}`);
            }

            let rows: { attributes: Record<string, any>; label: string }[] = [];
            if (def.context === InventoryContext.RED_LAN) rows = lans.map((l, i) => ({ attributes: l.attributes, label: `Registro LAN ${i + 1}` }));
            else if (def.context === InventoryContext.SERVICIOS_INTERNET)
                rows = links.map((l) => ({ attributes: l.attributes, label: `Enlace ${l.linkIdentifier}` }));
            else if (def.fields.length)
                rows = records
                    .filter((r) => r.context === def.context)
                    .map((r) => ({ attributes: r.attributes, label: `Equipo ${r.equipment?.code}` }));

            const firewallOff =
                def.equipmentEnabledWhen &&
                answers.find((a) => a.questionCode === def.equipmentEnabledWhen.question)?.answer !== def.equipmentEnabledWhen.answer;
            const needsRecords = def.fields.length > 0 && !firewallOff;

            if (needsRecords) {
                if (!rows.length) {
                    // Contexto de registros sin elementos: requiere declaración "No aplica" justificada
                    required++;
                    if (state?.notApplicable && state.justification) completed++;
                    else pending.push('Registre al menos un elemento o declare "No aplica" con justificación');
                }
                for (const row of rows) {
                    const status = requiredStatus(def, row.attributes, names);
                    required += status.total;
                    completed += status.total - status.missing.length;
                    if (status.missing.length) pending.push(`${row.label}: ${status.missing.map((m) => m.label).join(', ')}`);
                }
            }

            return {
                context: def.context,
                title: def.title,
                screen: def.screen,
                enabled,
                required,
                completed,
                progress: required ? Math.round((completed / required) * 10000) / 100 : 100,
                records: rows.length,
                notApplicable: !!state?.notApplicable,
                pending,
            };
        });

        const active = contexts.filter((c) => c.enabled);
        const required = active.reduce((s, c) => s + c.required, 0);
        const completed = active.reduce((s, c) => s + c.completed, 0);
        return { progress: required ? Math.round((completed / required) * 10000) / 100 : 0, required, completed, contexts };
    }
}
