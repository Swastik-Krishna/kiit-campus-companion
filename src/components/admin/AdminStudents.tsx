import { useCallback, useState } from 'react';
import type { ProfileRequest } from '../../models/AcademicProfile';
import type { AdminService } from '../../services/AdminService';
import { previewStudents } from '../../utils/adminCsv';
import { AdminButton, AdminLoading, AdminMessage, Field, useAdminResource } from './AdminFields';
import { CsvImport } from './AdminImports';

export function AdminStudents({ service }: { service: AdminService }) {
  const loadDirectory = useCallback(() => service.fetchDirectory(), [service]);
  const loadRequests = useCallback(() => service.fetchProfileRequests(), [service]);
  const directory = useAdminResource(loadDirectory);
  const requests = useAdminResource(loadRequests);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const rows = (directory.data ?? []).filter((student) => (student.rollNo + ' ' + student.name).toLowerCase().includes(search.toLowerCase().trim()));
  const pending = requests.data ?? [];

  async function review(request: ProfileRequest, approve: boolean) {
    if (busy) return;
    setBusy(true); setError(''); setSuccess('');
    try {
      await service.reviewProfileRequest(request, approve);
      setSuccess(approve ? 'Academic record verified and published.' : 'Request declined.');
      requests.refresh(); directory.refresh();
    } catch { setError('Could not review the request. Refresh and try again.'); }
    finally { setBusy(false); }
  }

  return <div className="admin-stack">
    <div><h2>Student directory & verification</h2><p>Import authorized academic records by college roll number and review correction requests.</p></div>
    <section className="admin-panel">
      <div className="admin-heading"><div><h3>Verification and correction requests</h3><p>{pending.length} pending</p></div><AdminButton disabled={busy || requests.loading} onClick={() => { requests.refresh(); directory.refresh(); }}>Refresh</AdminButton></div>
      <AdminMessage error={error || (requests.error ? 'Could not load requests.' : '')} success={success} />
      {requests.loading && <AdminLoading label="Loading profile requests" />}
      {requests.data && !pending.length && <p>No requests awaiting review.</p>}
      {pending.map((request) => {
        const previous = directory.data?.find((entry) => entry.rollNo === request.rollNo);
        const details = request.academic;
        return <div key={request.uid} className="admin-row"><div>
          <strong>{details.name} · {request.rollNo}</strong>
          <p>{request.collegeEmail}</p>
          {previous && <p>Current: {previous.program} · {previous.branch} · Year {previous.year} · Semester {previous.semester} · Section {previous.section}</p>}
          <p>Requested: {details.program} · {details.branch} · Year {details.year} · Semester {details.semester} · Section {details.section}</p>
          <p>Reason: {request.reason}</p>
        </div><div className="admin-actions"><AdminButton primary disabled={busy} onClick={() => { void review(request, true); }}>Approve</AdminButton><AdminButton disabled={busy} onClick={() => { void review(request, false); }}>Decline</AdminButton></div></div>;
      })}
    </section>
    <CsvImport kind="students" description="Use the roll number exactly as it appears before @kiit.ac.in. Existing roll numbers are updated. Imported academic records are verified and auto-fill on login." preview={previewStudents} commit={service.importStudents} onSaved={directory.refresh} />
    <section className="admin-panel"><h3>Verified student directory</h3>
      <Field label="Search by roll number or name"><input value={search} onChange={(event) => setSearch(event.target.value)} /></Field>
      {directory.loading && <AdminLoading label="Loading directory" />}
      {directory.error && <AdminMessage error="Could not load student directory." />}
      {directory.data && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Roll number</th><th>Name</th><th>Program</th><th>Branch</th><th>Year</th><th>Semester</th><th>Section</th></tr></thead><tbody>
        {rows.map((item) => <tr key={item.rollNo}><td>{item.rollNo}</td><td>{item.name}</td><td>{item.program}</td><td>{item.branch}</td><td>{item.year}</td><td>{item.semester}</td><td>{item.section}</td></tr>)}
      </tbody></table>{!rows.length && <p style={{ padding: 12 }}>No matching directory records.</p>}</div>}
    </section>
  </div>;
}
