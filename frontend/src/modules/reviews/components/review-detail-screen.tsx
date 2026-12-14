'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';

import { useSession } from '@/modules/auth';
import { VersionBadge, VersionContent, type VersionDetail } from '@/modules/inventories';
import type { OrgUnitDetail } from '@/modules/organizational-units';
import { Alert, Button, ErrorState, Modal, PageHeader, Spinner, Textarea } from '@/shared/components/ui';
import { useApi } from '@/shared/hooks/use-api';
import { useMutation } from '@/shared/hooks/use-mutation';
import { formatDateTime } from '@/shared/lib/format';

import { reviewsService } from '../services/reviews.service';

/** REV-02: revisión de la versión completa; aprobar (RN-04) o devolver con observaciones. */
export function ReviewDetailScreen() {
  const { versionId } = useParams<{ versionId: string }>();
  const router = useRouter();
  const { user, can } = useSession();
  const detail = useApi<VersionDetail>(`/inventories/versions/${versionId}`);
  const unit = useApi<OrgUnitDetail>(detail.data ? `/units/${detail.data.version.unitId}` : null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState('');
  const [confirmApprove, setConfirmApprove] = useState(false);

  const approve = useMutation(async () => {
    await reviewsService.approve(versionId);
    router.push('/revision');
  });
  const giveBack = useMutation(async () => {
    const observations = [
      ...(general.trim() ? [{ observation: general.trim() }] : []),
      ...Object.entries(notes)
        .filter(([, v]) => v.trim())
        .map(([context, v]) => ({ context, observation: v.trim() })),
    ];
    if (!observations.length) throw new Error('Registre al menos una observación para devolver el inventario.');
    await reviewsService.return(versionId, observations);
    router.push('/revision');
  });

  if (detail.error) return <ErrorState error={detail.error} onRetry={detail.reload} />;
  if (!detail.data) return <Spinner />;
  const v = detail.data.version;
  const pending = v.status === 'PENDIENTE_REVISION';
  const ownWork = v.submittedByUsername === user.username || v.createdByUsername === user.username;
  const canDecide = pending && can('REVIEW:approve') && !ownWork;

  return (
    <>
      <nav className="mb-2 text-sm text-slate-500">
        <Link href="/revision" className="hover:underline">
          Revisión y aprobación
        </Link>{' '}
        / Versión {v.number}
      </nav>
      <PageHeader
        title={unit.data ? unit.data.name : 'Revisión de inventario'}
        code="REV-02"
        description={
          <>
            Versión {v.number} · Enviada {formatDateTime(v.submittedAt)} por {v.submittedByUsername} · <VersionBadge status={v.status} />
          </>
        }
        actions={
          canDecide && (
            <>
              <Button variant="danger" onClick={() => giveBack.run()} loading={giveBack.pending}>
                Devolver con observaciones
              </Button>
              <Button onClick={() => setConfirmApprove(true)}>Aprobar</Button>
            </>
          )
        }
      />
      {pending && ownWork && <Alert tone="warning" className="mb-4">No puede aprobar ni devolver un inventario registrado o enviado por usted.</Alert>}
      {(approve.error || giveBack.error) && <Alert tone="error" className="mb-4">{approve.error ?? giveBack.error}</Alert>}
      {canDecide && (
        <div className="mb-4">
          <Textarea placeholder="Observación general (opcional)" value={general} onChange={(e) => setGeneral(e.target.value)} />
        </div>
      )}
      <VersionContent
        detail={detail.data}
        extra={(context) =>
          canDecide && (
            <Textarea
              className="mt-3"
              placeholder="Observación para este contexto (opcional)"
              value={notes[context] ?? ''}
              onChange={(e) => setNotes((n) => ({ ...n, [context]: e.target.value }))}
            />
          )
        }
      />
      <Modal
        open={confirmApprove}
        title="Aprobar inventario"
        onClose={() => setConfirmApprove(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmApprove(false)}>
              Cancelar
            </Button>
            <Button onClick={() => approve.run()} loading={approve.pending}>
              Confirmar aprobación
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-700">
          La versión {v.number} pasará a ser la versión aprobada vigente de la unidad y la anterior quedará como histórica. ¿Desea continuar?
        </p>
      </Modal>
    </>
  );
}
