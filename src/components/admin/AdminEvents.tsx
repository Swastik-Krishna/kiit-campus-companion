import { useCallback, useRef, useState, type FormEvent } from 'react';
import type { CampusEvent, EventMedia, EventSeries } from '../../models/CampusRecords';
import type { AdminService } from '../../services/AdminService';
import { mediaProvider } from '../../services/media';
import { editionDateLabel, editionStatus, latestEdition, parseCampusDateTime } from '../../utils/eventEditions';
import { getCampusDate } from '../../utils/events';
import { normalizePaperLink } from '../../utils/pyqs';
import { isCampusEvent, isEventSeries } from '../../utils/recordValidation';
import { AdminButton, AdminLoading, AdminMessage, Field, MediaUrlInput, useAdminResource } from './AdminFields';

export function AdminEvents({ service, uid }: { service: AdminService; uid: string }) {
  const load = useCallback(async () => {
    const [series, events] = await Promise.all([service.fetchSeries(), service.fetchEvents()]);
    return { series: series.sort((a, b) => a.name.localeCompare(b.name)), events: events.sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt)) };
  }, [service]);
  const resource = useAdminResource(load);
  const [selectedSeries, setSelectedSeries] = useState<string>();
  const [selectedEvent, setSelectedEvent] = useState<string>();
  const [clone, setClone] = useState<string>();
  const [message, setMessage] = useState('');
  const series = resource.data?.series ?? [];
  const events = resource.data?.events ?? [];
  function saved(text: string) {
    setMessage(text);
    setSelectedSeries(undefined);
    setSelectedEvent(undefined);
    setClone(undefined);
    resource.refresh();
  }
  return <div className="admin-stack">
    <div className="admin-heading"><div><h2>Events & series</h2><p>Manage recurring series and publish their individual editions.</p></div><AdminButton onClick={resource.refresh} disabled={resource.loading}>Refresh</AdminButton></div>
    <AdminMessage success={message} error={resource.error ? 'Could not load events. Check your connection and administrator access.' : ''} />
    {resource.loading && <AdminLoading label="Loading event series and editions" />}
    {resource.data && <>
      <section className="admin-panel"><div className="admin-heading"><div><h3>Event series</h3><p>{series.length} series</p></div><AdminButton primary onClick={() => { setSelectedSeries('new'); setMessage(''); }}>New series</AdminButton></div>
        {selectedSeries && <SeriesForm key={selectedSeries} series={series.find((item) => item.id === selectedSeries)} service={service} onSaved={saved} onClose={() => setSelectedSeries(undefined)} />}
        <div className="admin-list">{series.length === 0 && <p>No event series yet. Create one to get started.</p>}
          {series.map((item) => <div className="admin-row" key={item.id}><div><strong>{item.name}</strong><p>{events.filter((event) => event.seriesId === item.id).length} editions · {item.id}</p></div><div className="admin-actions">
            <AdminButton ariaLabel={'Edit series ' + item.name} onClick={() => { setSelectedSeries(item.id); setMessage(''); }}>Edit</AdminButton>
            {latestEdition(events.filter((event) => !event.allDay), item.id) && <AdminButton ariaLabel={'Create next edition for ' + item.name} onClick={() => { setClone(item.id); setMessage(''); }}>Create next edition</AdminButton>}
          </div></div>)}
        </div>
        {clone && <CloneForm key={clone} seriesId={clone} latest={latestEdition(events.filter((event) => !event.allDay), clone)!} service={service} onSaved={saved} onClose={() => setClone(undefined)} />}
      </section>
      <section className="admin-panel"><div className="admin-heading"><div><h3>Event editions</h3><p>{events.length} editions</p></div><AdminButton primary disabled={!series.length} onClick={() => { setSelectedEvent('new'); setMessage(''); }}>New event</AdminButton></div>
        {!series.length && <p>Create an event series before publishing an edition.</p>}
        {selectedEvent && <EventForm key={selectedEvent} event={events.find((item) => item.id === selectedEvent)} series={series} service={service} uid={uid} onSaved={saved} onClose={() => setSelectedEvent(undefined)} />}
        <div className="admin-list">{events.length === 0 && <p>No editions yet.</p>}
          {events.map((event) => <div className="admin-row" key={event.id}><div><strong>{event.title}</strong><p>{series.find((item) => item.id === event.seriesId)?.name ?? 'Legacy event'} · {editionDateLabel(event)} · {event.venue}</p></div><AdminButton ariaLabel={'Edit event ' + event.title + ' ' + event.year} disabled={!series.length} onClick={() => { setSelectedEvent(event.id); setMessage(''); }}>Edit event</AdminButton></div>)}
        </div>
      </section>
    </>}
  </div>;
}

type FormCallbacks = { service: AdminService; onSaved: (message: string) => void; onClose: () => void };

function SeriesForm({ series, service, onSaved, onClose }: FormCallbacks & { series?: EventSeries }) {
  const id = useRef(series?.id);
  const [name, setName] = useState(series?.name ?? '');
  const [about, setAbout] = useState(series?.about ?? '');
  const [cover, setCover] = useState(series?.coverImage ?? '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const locked = busy || uploading;

  async function save(event: FormEvent) {
    event.preventDefault();
    if (locked) return;
    setError('');
    const coverImage = cover.trim() ? normalizePaperLink(cover) : '';
    if (coverImage === undefined) { setError('Enter a public HTTPS cover image URL.'); return; }
    const data = { id: id.current ?? (id.current = crypto.randomUUID()), name: name.trim(), about, coverImage };
    if (!isEventSeries(data)) { setError('Enter a series name and valid cover link.'); return; }
    setBusy(true);
    try { await service.saveSeries(data); onSaved(series ? 'Series updated.' : 'Series created.'); }
    catch { setError('Could not save the series. Check your connection and access, then retry.'); }
    finally { setBusy(false); }
  }

  return <form className="admin-stack" onSubmit={(event) => { void save(event); }}>
    <h3>{series ? 'Edit series' : 'Create series'}</h3>
    <Field label="Series name"><input required value={name} onChange={(event) => setName(event.target.value)} disabled={locked} /></Field>
    <Field label="About"><textarea value={about} onChange={(event) => setAbout(event.target.value)} disabled={locked} /></Field>
    <MediaUrlInput label="Cover image URL (optional)" type="image" value={cover} onChange={setCover} busy={locked} onUploading={setUploading} onError={setError} />
    <AdminMessage error={error} />
    <div className="admin-actions"><AdminButton primary type="submit" disabled={locked}>{uploading ? 'Uploading…' : busy ? 'Saving…' : 'Save series'}</AdminButton><AdminButton disabled={locked} onClick={onClose}>Cancel</AdminButton></div>
  </form>;
}

// Stored instants are UTC; the editor presents the campus's IST wall clock.
function dateInput(value?: string) {
  return value ? new Date(Date.parse(value) + 330 * 60_000).toISOString().slice(0, 16).replace('T', ' ') : '';
}

type MediaDraft = EventMedia & { key: string };

function EventForm({ event, series, service, uid, onSaved, onClose }: FormCallbacks & { event?: CampusEvent; series: EventSeries[]; uid: string }) {
  const id = useRef(event?.id);
  const [seriesId, setSeriesId] = useState(series.some((item) => item.id === event?.seriesId) ? event!.seriesId : series[0]?.id ?? '');
  const [title, setTitle] = useState(event?.title ?? '');
  const [start, setStart] = useState(event?.allDay ? '' : dateInput(event?.startAt));
  const [end, setEnd] = useState(event?.allDay ? '' : dateInput(event?.endAt));
  const [venue, setVenue] = useState(event?.venue ?? '');
  const [description, setDescription] = useState(event?.description ?? '');
  const [completed, setCompleted] = useState(event?.status === 'completed');
  const [media, setMedia] = useState<MediaDraft[]>(() => (event?.media ?? []).map((item, index) => ({ ...item, key: String(index) })));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const locked = busy || uploading;

  function changeMedia(key: string, patch: Partial<EventMedia>) {
    setMedia((items) => items.map((item) => item.key === key ? { ...item, ...patch } : item));
  }

  async function save(form: FormEvent) {
    form.preventDefault();
    if (locked) return;
    setError('');
    const startAt = start === dateInput(event?.startAt) ? event?.startAt : parseCampusDateTime(start);
    const endAt = end === dateInput(event?.endAt) ? event?.endAt : parseCampusDateTime(end);
    if (!startAt || !endAt || Date.parse(endAt) <= Date.parse(startAt)) { setError('Enter valid IST dates in YYYY-MM-DD HH:mm format, with end after start.'); return; }
    if (!series.some((item) => item.id === seriesId)) { setError('Choose an existing event series.'); return; }
    const attachments = media.map(({ key: _key, ...item }) => ({ ...item, url: normalizePaperLink(item.url) ?? '' }));
    const data: CampusEvent = {
      id: id.current ?? (id.current = crypto.randomUUID()), seriesId, year: Number(getCampusDate(new Date(startAt)).slice(0, 4)),
      title: title.trim(), startAt, endAt, venue: venue.trim(), description, media: attachments,
      status: completed ? 'completed' : 'upcoming', createdBy: event && !event.allDay ? event.createdBy : uid,
    };
    data.status = editionStatus(data, new Date());
    if (!isCampusEvent(data)) { setError('Complete the title, venue and every media URL using HTTPS.'); return; }
    setBusy(true);
    try { await service.saveEvent(data); onSaved(event ? 'Event updated.' : 'Event published.'); }
    catch { setError('Could not save the event. Check your connection and access, then retry.'); }
    finally { setBusy(false); }
  }

  return <form className="admin-stack" onSubmit={(form) => { void save(form); }}>
    <h3>{event ? 'Edit event edition' : 'Create event edition'}</h3>
    {event?.allDay && <p>Choose a series and enter exact dates and times for this legacy event.</p>}
    <div className="admin-fields">
      <Field label="Event series"><select value={seriesId} onChange={(entry) => setSeriesId(entry.target.value)} disabled={locked}>{series.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Field label="Event title"><input required value={title} onChange={(entry) => setTitle(entry.target.value)} disabled={locked} /></Field>
      <Field label="Start date and time (IST)"><input required placeholder="YYYY-MM-DD HH:mm" value={start} onChange={(entry) => setStart(entry.target.value)} disabled={locked} /></Field>
      <Field label="End date and time (IST)"><input required placeholder="YYYY-MM-DD HH:mm" value={end} onChange={(entry) => setEnd(entry.target.value)} disabled={locked} /></Field>
      <Field label="Venue"><input required value={venue} onChange={(entry) => setVenue(entry.target.value)} disabled={locked} /></Field>
      <Field label="Status"><select value={completed ? 'completed' : 'auto'} onChange={(entry) => setCompleted(entry.target.value === 'completed')} disabled={locked}><option value="auto">Based on dates</option><option value="completed">Completed</option></select></Field>
      <Field label="Description" wide><textarea value={description} onChange={(entry) => setDescription(entry.target.value)} disabled={locked} /></Field>
    </div>
    <div className="admin-heading"><div><h3>Media gallery</h3><p>Add public Google Drive or Cloudinary HTTPS links.{mediaProvider.eventUploadsConfigured ? ' You can also upload files.' : ' File upload is available when Cloudinary is configured.'}</p></div><AdminButton disabled={locked} onClick={() => setMedia((items) => [...items, { key: crypto.randomUUID(), type: 'image', caption: '', url: '' }])}>Add media</AdminButton></div>
    {media.map((item, index) => <div className="admin-panel" key={item.key}>
      <div className="admin-heading"><strong>Media {index + 1}</strong><AdminButton ariaLabel={'Remove media ' + (index + 1)} disabled={locked} onClick={() => setMedia((items) => items.filter(({ key }) => key !== item.key))}>Remove</AdminButton></div>
      <div className="admin-fields">
        <Field label={'Media type ' + (index + 1)}><select disabled={locked} value={item.type} onChange={(entry) => changeMedia(item.key, { type: entry.target.value as EventMedia['type'] })}><option value="image">Image</option><option value="gif">GIF</option><option value="video">Video</option><option value="pdf">PDF</option></select></Field>
        <Field label={'Caption ' + (index + 1)}><input disabled={locked} value={item.caption} onChange={(entry) => changeMedia(item.key, { caption: entry.target.value })} /></Field>
      </div>
      <MediaUrlInput label={'Media URL ' + (index + 1)} required type={item.type} value={item.url} onChange={(url) => changeMedia(item.key, { url })} busy={locked} onUploading={setUploading} onError={setError} />
    </div>)}
    <AdminMessage error={error} />
    <div className="admin-actions"><AdminButton primary type="submit" disabled={locked}>{uploading ? 'Uploading…' : busy ? 'Saving…' : 'Save event'}</AdminButton><AdminButton disabled={locked} onClick={onClose}>Cancel</AdminButton></div>
  </form>;
}

function CloneForm({ seriesId, latest, service, onSaved, onClose }: FormCallbacks & { seriesId: string; latest: CampusEvent }) {
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const startAt = parseCampusDateTime(start), endAt = parseCampusDateTime(end);
    if (!startAt || !endAt || Date.parse(startAt) <= Date.parse(latest.startAt) || Date.parse(endAt) <= Date.parse(startAt)) { setError('Choose valid dates after the latest edition, with end after start.'); return; }
    setBusy(true); setError('');
    try { await service.createNextEdition(seriesId, startAt, endAt); onSaved('Next edition created.'); }
    catch { setError('Could not clone the edition. Refresh the series, check your dates and try again.'); }
    finally { setBusy(false); }
  }
  return <form className="admin-stack" onSubmit={(event) => { void save(event); }}>
    <h3>Create next edition</h3><p>Copy the details and media of {latest.title} ({editionDateLabel(latest)}).</p>
    <div className="admin-fields">
      <Field label="New start date and time (IST)"><input required placeholder="YYYY-MM-DD HH:mm" value={start} onChange={(event) => setStart(event.target.value)} disabled={busy} /></Field>
      <Field label="New end date and time (IST)"><input required placeholder="YYYY-MM-DD HH:mm" value={end} onChange={(event) => setEnd(event.target.value)} disabled={busy} /></Field>
    </div>
    <AdminMessage error={error} /><div className="admin-actions"><AdminButton primary type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create edition'}</AdminButton><AdminButton disabled={busy} onClick={onClose}>Cancel</AdminButton></div>
  </form>;
}
