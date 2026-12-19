import { useState } from 'react';
import type { AdminService } from '../../services/AdminService';
import { csvTemplate, csvTemplates, maxImportRows, previewSubjects, previewTimetable, validImportRecords, type CsvPreview } from '../../utils/adminCsv';
import { AdminButton, AdminMessage, Field } from './AdminFields';

type Kind = keyof typeof csvTemplates;

export function AdminImports({ service, kind }: { service: AdminService; kind: 'timetable' | 'subjects' }) {
  if (kind === 'timetable') return <div className="admin-stack">
    <div><h2>Timetable import</h2><p>Publish class schedules for specific branches, semesters and sections.</p></div>
    <CsvImport kind={kind} description="Enter the assigned section number or code exactly as students enter it (e.g. 12). Use consistent slot IDs within each group. Days accept Sunday–Saturday or 0–6. Times use 24-hour HH:mm. An existing group/slot ID is updated; other slots remain." preview={previewTimetable} commit={service.importTimetable} />
  </div>;
  return <div className="admin-stack">
    <div><h2>Subject catalog</h2><p>Import subject names, credits, semesters and branch assignments.</p></div>
    <CsvImport kind={kind} description="Use the same subject codes and branch names students see in Profile. Separate multiple branches with |. Existing subject codes are updated." preview={previewSubjects} commit={service.importSubjects} />
  </div>;
}

export function CsvImport<T>({ kind, description, preview, commit, onSaved }: {
  kind: Kind; description: string; preview: (text: string) => CsvPreview<T>; commit: (items: T[]) => Promise<void>; onSaved?: () => void;
}) {
  const [source, setSource] = useState('');
  const [result, setResult] = useState<CsvPreview<T>>();
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const locked = reading || saving;
  const records = result && validImportRecords(result);
  const invalidCount = result?.rows.filter((row) => row.error).length ?? 0;
  const columns = csvTemplates[kind].columns;

  function change(text: string) { setSource(text); setResult(undefined); setError(''); setSuccess(''); }

  async function save() {
    if (locked || !records) return;
    setError(''); setSuccess(''); setSaving(true);
    try {
      await commit(records);
      setSuccess('Saved ' + records.length + (records.length === 1 ? ' record.' : ' records.'));
      setResult(undefined);
      onSaved?.();
    } catch { setError('Could not import the records. Check your connection and administrator access, then retry.'); }
    finally { setSaving(false); }
  }

  return <section className="admin-panel">
    <div className="admin-heading"><div><h3>CSV import</h3><p>{description}</p><p className="admin-subtle">Up to {maxImportRows} rows per import.</p></div>
      <a className="admin-button" download={kind + '-template.csv'} href={'data:text/csv;charset=utf-8,' + encodeURIComponent(csvTemplate(kind))}>Download template</a>
    </div>
    <Field label="Choose CSV file"><input type="file" accept=".csv,text/csv" disabled={locked}
      onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        setReading(true);
        void file.text().then(change).catch(() => setError('Could not read the CSV file.')).finally(() => setReading(false));
      }} /></Field>
    <Field label="Or paste CSV"><textarea value={source} disabled={locked} spellCheck={false} rows={6} placeholder={csvTemplate(kind)} onChange={(event) => change(event.target.value)} /></Field>
    <div className="admin-actions"><AdminButton primary disabled={locked || !source.trim()} onClick={() => { setError(''); setSuccess(''); setResult(preview(source)); }}>Preview and validate</AdminButton>
      <AdminButton disabled={locked || !source} onClick={() => change('')}>Clear</AdminButton></div>
    {result && <>
      <AdminMessage error={result.error} />
      {!!result.rows.length && <>
        <div className="admin-heading">
          <div><h3>Import preview</h3><p role="status">{result.rows.length} rows · {invalidCount} invalid · {result.rows.length - invalidCount} valid</p></div>
          <AdminButton primary disabled={locked || !records} onClick={() => { void save(); }}>{saving ? 'Saving…' : 'Save ' + result.rows.length + (result.rows.length === 1 ? ' record' : ' records')}</AdminButton>
        </div>
        {invalidCount > 0 && <p className="admin-error" role="alert">Fix all invalid rows before saving.</p>}
        <div className="admin-table-wrap" tabIndex={0} aria-label="CSV validation preview"><table className="admin-table"><thead><tr><th>Line</th>{columns.map((column) => <th key={column}>{column}</th>)}<th>Validation</th></tr></thead>
          <tbody>{result.rows.map((row) => <tr key={row.line}><td>{row.line}</td>{columns.map((column, index) => <td key={column}>{row.values[index] ?? '—'}</td>)}<td className={row.error ? 'admin-invalid' : ''}>{row.error ?? 'Valid'}</td></tr>)}</tbody>
        </table></div>
      </>}
    </>}
    <AdminMessage error={error} success={success} />
  </section>;
}
