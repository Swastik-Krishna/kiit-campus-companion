import { useCallback, useRef, useState } from 'react';
import type { AdminService } from '../../services/AdminService';
import { previewPyqs } from '../../utils/adminCsv';
import { examLabels, normalizePaperLink, paperEditionLabel } from '../../utils/pyqs';
import { AdminButton, AdminLoading, AdminMessage, useAdminResource } from './AdminFields';
import { AdminPaperForm } from './AdminPaperForm';
import { CsvImport } from './AdminImports';

export function AdminPyqs({ service }: { service: AdminService }) {
  const loadPending = useCallback(() => service.fetchPendingPyqs(), [service]);
  const loadSubjects = useCallback(() => service.fetchCatalog(), [service]);
  const queue = useAdminResource(loadPending);
  const catalog = useAdminResource(loadSubjects);
  const [busy, setBusy] = useState<string>();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const operation = useRef(false);
  const [approved, setApproved] = useState<string[]>([]);
  const pending = queue.data?.filter((paper) => !approved.includes(paper.id)) ?? [];

  async function approve(id: string) {
    if (operation.current) return;
    operation.current = true;
    setBusy(id); setError(''); setSuccess('');
    try { await service.approvePyq(id); setApproved((items) => [...items, id]); setSuccess('Paper approved and published.'); queue.refresh(); }
    catch { setError('Could not approve the paper. Check the subject, file link, connection and access.'); }
    finally { setBusy(undefined); operation.current = false; }
  }

  return <div className="admin-stack">
    <div><h2>Previous year questions</h2><p>Review student submissions and add approved papers in bulk.</p></div>
    <section className="admin-panel">
      <div className="admin-heading"><div><h3>Approval queue</h3><p>{pending.length} pending {pending.length === 1 ? 'paper' : 'papers'}</p></div><AdminButton disabled={queue.loading || !!busy} onClick={() => { setApproved([]); queue.refresh(); catalog.refresh(); }}>Refresh</AdminButton></div>
      <AdminMessage error={error || (queue.error ? 'Could not load the approval queue.' : catalog.error ? 'Could not load subject catalog. Refresh to review submissions.' : '')} success={success} />
      {queue.loading && <AdminLoading label="Loading pending papers" />}
      {queue.data && !pending.length && <p>No papers awaiting approval.</p>}
      <div className="admin-list">{pending.map((paper) => {
        const link = normalizePaperLink(paper.fileUrl);
        const subject = catalog.data?.find((item) => item.subjectCode === paper.subjectCode);
        return <div className="admin-row" key={paper.id}>
          <div style={{ minWidth: 0, flex: '1 1 230px' }}><strong>{paper.subjectName} · {paperEditionLabel(paper)}</strong><p>{paper.subjectCode} · Semester {paper.semester} · {paper.branches.join(', ')}</p>
            {catalog.data && !subject && <p className="admin-error">Subject code is missing from the catalog.</p>}
            {subject && (subject.name !== paper.subjectName || subject.semester !== paper.semester) && <p>Approval will use the current catalog metadata for {subject.name}.</p>}
          </div>
          <div className="admin-actions">
            {link && <a className="admin-button" href={link} target="_blank" rel="noopener noreferrer">Open PDF</a>}
            <AdminButton ariaLabel={'Approve ' + paper.subjectName + ' ' + examLabels[paper.examType] + ' ' + paper.year} primary disabled={!!busy || !link || !subject || catalog.loading} onClick={() => { void approve(paper.id); }}>{busy === paper.id ? 'Approving…' : 'Approve'}</AdminButton>
          </div>
        </div>;
      })}</div>
    </section>
    {catalog.loading && !catalog.data && <AdminLoading label="Loading subjects for bulk import" />}
    {catalog.data && <AdminPaperForm subjects={catalog.data} service={service} />}
    {catalog.data && <CsvImport kind="pyqs" description="Enter subjectCode, mid/end, year and a public HTTPS PDF or Drive link. Optional term (spring/autumn) and setNumber identify multiple papers in the same year. Subject names, semesters and branches are taken from the current catalog. Imported papers are published as approved."
      preview={(text) => previewPyqs(text, catalog.data!)} commit={service.importPyqs} />}
  </div>;
}
