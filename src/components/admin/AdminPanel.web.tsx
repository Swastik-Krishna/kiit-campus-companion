import { Link } from 'expo-router';
import { useMemo, useState, type CSSProperties } from 'react';
import { useAuth } from '../AuthProvider';
import { RouteGate } from '../RouteGate';
import { ScreenSkeleton } from '../Skeleton';
import { useAdminClaim } from '../../utils/useAdminClaim';
import { createAdminService } from '../../services/AdminService';
import { useTheme } from '../../theme/theme';
import { AdminEvents } from './AdminEvents';
import { AdminImports } from './AdminImports';
import { AdminPyqs } from './AdminPyqs';
import { AdminStudents } from './AdminStudents';
import { AdminRollNumber } from './AdminRollNumber';
import { adminStyles } from './adminStyles';

const sections = [
  { id: 'events', label: 'Events', description: 'Series, editions and media' },
  { id: 'timetable', label: 'Timetables', description: 'Import class schedules' },
  { id: 'subjects', label: 'Subjects', description: 'Manage the subject catalog' },
  { id: 'pyqs', label: 'PYQs', description: 'Review and import papers' },
  { id: 'students', label: 'Students', description: 'Directory & verification' },
  { id: 'roll', label: 'Roll numbers', description: 'Correct a student roll number' },
] as const;

export function AdminPanel() {
  const auth = useAuth();
  const user = auth.status === 'ready' ? auth.user : null;
  const claim = useAdminClaim(user, true);
  return <RouteGate requireUser>
    {claim === 'checking' ? <ScreenSkeleton label="Checking administrator access" /> :
      claim === 'allowed' && user ? <AdminWorkspace key={user.uid} uid={user.uid} /> :
      <AdminFrame><div className="admin-panel admin-access">
        <h1>{claim === 'unavailable' ? 'Administrator access unavailable' : 'Access restricted'}</h1>
        <p>{claim === 'unavailable' ? 'Connect to verify your administrator account, then reopen this page.' : 'This workspace requires an administrator claim on your KIIT Google account.'}</p>
        <Link href="/" className="admin-button">Return to Home</Link>
      </div></AdminFrame>}
  </RouteGate>;
}

function AdminFrame({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const tokens = Object.fromEntries(Object.entries(colors).map(([key, value]) => ['--' + key, value])) as CSSProperties;
  return <main className="admin-shell" style={tokens}>
    <style>{adminStyles}</style>
    <div className="admin-wrap">{children}</div>
  </main>;
}

function AdminWorkspace({ uid }: { uid: string }) {
  const service = useMemo(() => createAdminService(uid), [uid]);
  const [section, setSection] = useState<(typeof sections)[number]['id']>('events');

  return <AdminFrame>
    <header className="admin-header">
      <div><span className="admin-kicker">KIIT Companion</span><h1>Campus administration</h1><p>Manage shared campus content and academic records.</p></div>
      <Link className="admin-button" href="/">Back to Home</Link>
    </header>
    <div className="admin-layout">
      <nav className="admin-nav" aria-label="Administration sections">
        {sections.map((item) => <button key={item.id} className={section === item.id ? 'admin-nav-active' : ''} aria-pressed={section === item.id} onClick={() => setSection(item.id)}>
          <strong>{item.label}</strong><small>{item.description}</small>
        </button>)}
      </nav>
      <div className="admin-content">
        {section === 'events' && <AdminEvents service={service} uid={uid} />}
        {section === 'timetable' && <AdminImports key="timetable" service={service} kind="timetable" />}
        {section === 'subjects' && <AdminImports key="subjects" service={service} kind="subjects" />}
        {section === 'pyqs' && <AdminPyqs service={service} />}
        {section === 'students' && <AdminStudents service={service} />}
        {section === 'roll' && <AdminRollNumber service={service} />}
      </div>
    </div>
  </AdminFrame>;
}
