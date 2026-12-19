import { useState, type FormEvent } from 'react';
import type { CatalogSubject, ExamTerm, ExamType } from '../../models/CampusRecords';
import type { AdminService } from '../../services/AdminService';
import { mediaProvider } from '../../services/media';
import { createPaperDetails, normalizePaperLink, parsePaperYear, validatePdf } from '../../utils/pyqs';
import { AdminButton, AdminMessage, Field } from './AdminFields';

export function AdminPaperForm({ subjects, service }: { subjects: CatalogSubject[]; service: AdminService }) {
  const [code, setCode] = useState('');
  const [examType, setExamType] = useState<ExamType>('mid');
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [term, setTerm] = useState<ExamTerm>('spring');
  const [setNumber, setSetNumber] = useState('1');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const locked = busy || uploading;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (locked) return;
    setError(''); setSuccess('');
    const subject = subjects.find((item) => item.subjectCode === code);
    const examYear = parsePaperYear(year);
    const fileUrl = normalizePaperLink(url);
    const number = /^\d+$/.test(setNumber) ? Number(setNumber) : NaN;
    if (!subject || examYear === undefined || !fileUrl || !Number.isSafeInteger(number) || number <= 0) {
      setError('Choose a subject, exam year, positive paper number and public HTTPS PDF link.'); return;
    }
    setBusy(true);
    try {
      await service.importPyqs([{ ...createPaperDetails(subject, examType, examYear), term, setNumber: number, fileUrl }]);
      setSuccess('Paper published.'); setUrl(''); setSetNumber(String(number + 1));
    } catch { setError('Could not publish the paper. Check your connection and access.'); }
    finally { setBusy(false); }
  }

  return <form className="admin-panel" onSubmit={(event) => { void save(event); }}>
    <div><h3>Add individual paper</h3><p>Publish a PDF for a subject, exam, term, year and paper set.</p></div>
    <div className="admin-fields">
      <Field label="Subject"><select required disabled={locked} value={code} onChange={(e) => setCode(e.target.value)}>
        <option value="">Choose subject</option>{subjects.map((item) => <option key={item.subjectCode} value={item.subjectCode}>{item.subjectCode} · {item.name}</option>)}
      </select></Field>
      <Field label="Exam type"><select disabled={locked} value={examType} onChange={(e) => setExamType(e.target.value as ExamType)}><option value="mid">Mid Sem</option><option value="end">End Sem</option></select></Field>
      <Field label="Term"><select disabled={locked} value={term} onChange={(e) => setTerm(e.target.value as ExamTerm)}><option value="spring">Spring</option><option value="autumn">Autumn</option></select></Field>
      <Field label="Exam year"><input value={year} disabled={locked} onChange={(e) => setYear(e.target.value)} /></Field>
      <Field label="Paper number"><input value={setNumber} disabled={locked} onChange={(e) => setSetNumber(e.target.value)} /></Field>
      <Field label="PDF or Google Drive URL" wide><input type="url" required disabled={locked} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></Field>
    </div>
    {mediaProvider.configured && <Field label="Upload PDF"><input type="file" accept="application/pdf,.pdf" disabled={locked}
      onChange={(entry) => {
        const file = entry.currentTarget.files?.[0]; entry.currentTarget.value = '';
        if (!file) return;
        setUploading(true); setError(''); const uploadId = crypto.randomUUID();
        void validatePdf(file, file.name).then(() => mediaProvider.uploadPdf(file, uploadId))
          .then(setUrl).catch((failure: unknown) => setError(failure instanceof Error ? failure.message : 'Could not upload PDF.'))
          .finally(() => setUploading(false));
      }} /></Field>}
    <AdminMessage error={error} success={success} />
    <div className="admin-actions"><AdminButton primary type="submit" disabled={locked}>{uploading ? 'Uploading…' : busy ? 'Publishing…' : 'Publish paper'}</AdminButton></div>
  </form>;
}
