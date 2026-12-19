import { useState, type FormEvent } from 'react';
import type { AdminService } from '../../services/AdminService';
import { isDocumentSegment } from '../../utils/recordValidation';
import { AdminButton, AdminMessage, Field } from './AdminFields';

export function AdminRollNumber({ service }: { service: AdminService }) {
  const [uid, setUid] = useState('');
  const [rollNo, setRollNo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError(''); setSuccess('');
    if (!isDocumentSegment(uid.trim()) || !rollNo.trim()) { setError('Enter a valid Firebase user UID and corrected roll number.'); return; }
    setBusy(true);
    try { await service.updateRollNumber(uid.trim(), rollNo.trim()); setSuccess('Roll number updated.'); setUid(''); setRollNo(''); }
    catch { setError('Could not update the roll number. Check the UID, connection and administrator access.'); }
    finally { setBusy(false); }
  }

  return <div className="admin-stack"><div><h2>Roll number corrections</h2><p>Use the student’s UID from Firebase Authentication to correct their roll number.</p></div>
    <form className="admin-panel" onSubmit={(event) => { void save(event); }}>
      <Field label="Student Firebase UID"><input required disabled={busy} value={uid} onChange={(event) => setUid(event.target.value)} /></Field>
      <Field label="Corrected roll number"><input required disabled={busy} value={rollNo} onChange={(event) => setRollNo(event.target.value)} /></Field>
      <AdminMessage error={error} success={success} />
      <div className="admin-actions"><AdminButton primary type="submit" disabled={busy}>{busy ? 'Updating…' : 'Update roll number'}</AdminButton></div>
    </form>
  </div>;
}
