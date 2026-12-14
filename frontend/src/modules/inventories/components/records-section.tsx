'use client';

import { useState } from 'react';

import { Alert, Badge, Button, Card, DataTable, Spinner, type Column } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';

import type { Attributes, ContextDefinition, InventoryItem, ItemsData } from '../types/inventory.types';
import { ORIGIN_LABEL } from '../types/inventory.types';
import { displayValue, toPayload } from '../utils/fields';
import { GroupedFormModal } from './grouped-form-modal';
import { InventoryUnitContext } from '../context/inventory-unit-context';
import { RecordFormModal } from './record-form-modal';

type Mutate = (fn: (rowVersion: number | undefined) => Promise<{ rowVersion?: number }>) => Promise<string | null>;

/** Columnas resumidas de la tabla (las demás se ven en el formulario). */
const SUMMARY_LIMIT = 6;

/**
 * Registros del contexto: equipos individuales (INV-03/04/06/07), agregados LAN (INV-05)
 * o enlaces de Internet (INV-08).
 */
export function RecordsSection({
  unitId,
  definition,
  version,
  editable,
  blockedReason,
  mutate,
  services,
}: {
  unitId: string;
  definition: ContextDefinition;
  version: string;
  editable: boolean;
  blockedReason?: string | null;
  mutate: Mutate;
  services: {
    createEquipment: (rv: number | undefined, attributes: Attributes) => Promise<{ rowVersion?: number }>;
    createGrouped: (rv: number | undefined, common: Attributes, items: { code: string; serialNumber?: string }[]) => Promise<{ rowVersion?: number }>;
    updateEquipment: (rv: number | undefined, recordId: string, attributes: Attributes) => Promise<{ rowVersion?: number }>;
    saveLan: (rv: number | undefined, aggregates: Attributes[]) => Promise<{ rowVersion?: number }>;
    createLink: (rv: number | undefined, attributes: Attributes) => Promise<{ rowVersion?: number }>;
    updateLink: (rv: number | undefined, linkId: string, attributes: Attributes) => Promise<{ rowVersion?: number }>;
  };
}) {
  const { data, loading, error, reload } = useApi<ItemsData>(`/inventories/${unitId}/contexts/${definition.context}/items`, { version });
  const [editing, setEditing] = useState<InventoryItem | 'new' | null>(null);
  const [grouped, setGrouped] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const isLan = definition.kind === 'evaluation+aggregate';
  const isLinks = definition.kind === 'links';
  const items = data?.items ?? [];
  const labels = data?.catalogLabels ?? {};
  const canWrite = editable && !blockedReason;

  const columns: Column<InventoryItem>[] = [
    ...(!isLan && !isLinks
      ? [
          {
            key: 'origin',
            header: 'Origen',
            render: (i: InventoryItem) =>
              i.origin ? (
                <Badge tone={i.origin === 'MANUAL' ? 'slate' : i.origin === 'AGRUPADO' ? 'blue' : 'violet'}>{ORIGIN_LABEL[i.origin]}</Badge>
              ) : null,
          },
        ]
      : []),
    ...definition.fields.slice(0, SUMMARY_LIMIT).map((f) => ({
      key: f.key,
      header: f.label,
      render: (i: InventoryItem) => (
        <span className={f.key === 'code' ? 'font-mono text-xs' : undefined}>{displayValue(f, i.attributes[f.key], labels)}</span>
      ),
    })),
    ...(canWrite
      ? [
          {
            key: 'actions',
            header: '',
            className: 'text-right',
            render: (i: InventoryItem) => (
              <Button size="sm" variant="ghost" onClick={() => setEditing(i)}>
                Editar
              </Button>
            ),
          },
        ]
      : []),
  ];

  async function done(fn: (rv: number | undefined) => Promise<{ rowVersion?: number }>, success: string) {
    const err = await mutate(fn);
    if (!err) {
      setEditing(null);
      setGrouped(false);
      setNotice(success);
      reload();
    }
    return err;
  }

  async function saveRecord(attrs: Attributes) {
    const payload = toPayload(definition.fields, attrs);
    const current = editing !== 'new' ? editing : null;
    if (isLan) {
      const others = items.filter((i) => i.id !== current?.id).map((i) => i.attributes);
      return done((rv) => services.saveLan(rv, [...others, payload]), 'Punto LAN guardado.');
    }
    if (isLinks) {
      return done((rv) => (current ? services.updateLink(rv, current.id, payload) : services.createLink(rv, payload)), 'Enlace guardado.');
    }
    return done((rv) => (current ? services.updateEquipment(rv, current.id, payload) : services.createEquipment(rv, payload)), 'Equipo guardado.');
  }

  async function removeLan(item: InventoryItem) {
    await done(
      (rv) =>
        services.saveLan(
          rv,
          items.filter((i) => i.id !== item.id).map((i) => i.attributes),
        ),
      'Registro LAN eliminado.',
    );
  }

  const noun = isLan ? 'registro LAN' : isLinks ? 'enlace' : 'equipo';

  return (
    <Card
      title={`${isLan ? 'Puntos de red por categoría' : isLinks ? 'Enlaces de Internet' : 'Equipos registrados'} (${items.length})`}
      actions={
        canWrite && (
          <div className="flex gap-2">
            {definition.allowGrouped && (
              <Button size="sm" variant="secondary" onClick={() => setGrouped(true)}>
                Registro agrupado
              </Button>
            )}
            <Button size="sm" onClick={() => setEditing('new')}>
              Agregar {noun}
            </Button>
          </div>
        )
      }
    >
      {blockedReason && (
        <Alert tone="warning" className="mb-3">
          {blockedReason}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" className="mb-3">
          {notice}
        </Alert>
      )}
      {error && <Alert tone="error">{error.message}</Alert>}
      {loading && !data ? (
        <Spinner />
      ) : (
        <DataTable
          rows={items}
          rowKey={(i) => i.id}
          columns={
            isLan && canWrite
              ? [
                  ...columns,
                  {
                    key: 'remove',
                    header: '',
                    render: (i) => (
                      <Button size="sm" variant="ghost" className="text-red-700" onClick={() => removeLan(i)}>
                        Quitar
                      </Button>
                    ),
                  },
                ]
              : columns
          }
          empty={`No hay ${noun}s registrados en esta versión.`}
        />
      )}

      {editing && (
        <InventoryUnitContext.Provider value={unitId}>
          <RecordFormModal
            title={editing === 'new' ? `Agregar ${noun}` : `Editar ${noun}`}
            fields={definition.fields}
            initial={editing === 'new' ? {} : { ...editing.attributes }}
            onClose={() => setEditing(null)}
            onSubmit={saveRecord}
          />
        </InventoryUnitContext.Provider>
      )}
      {grouped && (
        <InventoryUnitContext.Provider value={unitId}>
          <GroupedFormModal
            fields={definition.fields}
            onClose={() => setGrouped(false)}
            onSubmit={(common, list) =>
              done(
                (rv) =>
                  services.createGrouped(
                    rv,
                    toPayload(
                      definition.fields.filter((f) => f.key !== 'code' && f.key !== 'serialNumber'),
                      common,
                    ),
                    list,
                  ),
                `${list.length} equipo(s) registrados.`,
              )
            }
          />
        </InventoryUnitContext.Provider>
      )}
    </Card>
  );
}
