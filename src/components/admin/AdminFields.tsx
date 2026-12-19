import { useEffect, useState, type ReactNode } from 'react';
import { mediaProvider } from '../../services/media';
import type { EventMedia } from '../../models/CampusRecords';

export function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return <label className={'admin-field' + (wide ? ' admin-wide' : '')}>{label}{children}</label>;
}

export function AdminButton({ children, primary, disabled, onClick, ariaLabel, type = 'button' }: {
  children: ReactNode; primary?: boolean; disabled?: boolean; onClick?: () => void; ariaLabel?: string; type?: 'button' | 'submit';
}) {
  return <button className={'admin-button' + (primary ? ' admin-primary' : '')} type={type} aria-label={ariaLabel} disabled={disabled} onClick={onClick}>{children}</button>;
}

export function AdminMessage({ error, success }: { error?: string; success?: string }) {
  return <>{error && <div className="admin-error" role="alert">{error}</div>}{success && <div className="admin-success" role="status">{success}</div>}</>;
}

export function AdminLoading({ label }: { label: string }) {
  return <div className="admin-list" role="status" aria-label={label}><div className="admin-skeleton" /><div className="admin-skeleton" /><div className="admin-skeleton" /></div>;
}

export function useAdminResource<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<{ load: typeof load; reload: number; data?: T; error: boolean }>();
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    void load().then((data) => {
      if (active) setResult({ load, reload, data, error: false });
    }).catch(() => {
      if (active) setResult((previous) => ({ load, reload, data: previous?.load === load ? previous.data : undefined, error: true }));
    });
    return () => { active = false; };
  }, [load, reload]);
  const current = result?.load === load ? result : undefined;
  return { data: current?.data, error: current?.reload === reload && current.error, loading: current?.reload !== reload, refresh: () => setReload((value) => value + 1) };
}

const accepted: Record<EventMedia['type'], string> = { image: 'image/*', gif: 'image/gif', video: 'video/*', pdf: 'application/pdf,.pdf' };

export function MediaUrlInput({ label, value, onChange, type, busy, onUploading, onError, required }: {
  label: string; value: string; onChange: (value: string) => void; type: EventMedia['type']; busy: boolean;
  onUploading: (value: boolean) => void; onError: (value: string) => void; required?: boolean;
}) {
  return <div className="admin-stack" style={{ gap: 8 }}>
    <Field label={label}><input type="url" placeholder="https://…" value={value} onChange={(event) => onChange(event.target.value)} required={required} disabled={busy} /></Field>
    {mediaProvider.eventUploadsConfigured && mediaProvider.uploadEventMedia && <Field label={'Upload ' + type}>
      <input type="file" accept={accepted[type]} disabled={busy} onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        onUploading(true);
        onError('');
        void mediaProvider.uploadEventMedia!(file, file.name, type).then(onChange)
          .catch((error: unknown) => onError(error instanceof Error ? error.message : 'Media upload failed.'))
          .finally(() => onUploading(false));
      }} />
    </Field>}
  </div>;
}
