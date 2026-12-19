import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Pyq } from '../models/CampusRecords';
import type { QueuedPaper } from '../services/PyqSubmissionService';
import { useTheme } from '../theme/theme';
import { examLabels } from '../utils/pyqs';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { PyqAction, PyqBack, PyqList } from './PyqLayout';
import { SkeletonList } from './Skeleton';

type Entry = { id: string; name: string; code: string; exam: Pyq['examType']; year: number; status: 'queued' | 'pending' | 'approved'; failed?: boolean };

export function PyqSubmissions() {
  const { colors, spacing, typography } = useTheme();
  const { submissions, myPapers } = useCampusData();
  const remote = useCampusRecordCollection(myPapers);
  const [local, setLocal] = useState<{ service: typeof submissions; items: QueuedPaper[] }>();
  useEffect(() => {
    let active = true;
    let revision = 0;
    const load = () => {
      const current = ++revision;
      void submissions.list().then((items) => { if (active && current === revision) setLocal({ service: submissions, items }); }).catch(() => { if (active) setLocal({ service: submissions, items: [] }); });
    };
    const unsubscribe = submissions.subscribe(load);
    load();
    return () => { active = false; unsubscribe(); };
  }, [submissions]);
  const queued = local?.service === submissions ? local.items : [];
  const confirmedIds = new Set(remote.items.map((paper) => paper.id));
  const items: Entry[] = [
    ...queued.filter((paper) => !confirmedIds.has(paper.id)).map((paper): Entry => ({ id: paper.id, name: paper.details.subjectName, code: paper.details.subjectCode, exam: paper.details.examType, year: paper.details.year, status: paper.status === 'submitted' ? 'pending' : 'queued', failed: paper.failed })),
    ...[...remote.items].sort((a, b) => b.year - a.year).map((paper): Entry => ({ id: paper.id, name: paper.subjectName, code: paper.subjectCode, exam: paper.examType, year: paper.year, status: paper.status })),
  ];
  const retry = () => { void submissions.sync().then(() => myPapers.refresh()).catch(() => {}); };
  const header = <View style={{ gap: spacing.md }}><PyqBack /><PageHeader title="My submissions" description="Track papers you have submitted for review." /><View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}><PyqAction primary href="/pyqs/upload" label="Upload PYQ" icon="cloud-upload-outline" />{items.some((item) => item.status === 'queued') && <ProfileButton label="Retry sync" onPress={retry} />}</View>{remote.status === 'ready' && remote.cached && <Text style={[typography.label, { color: colors.muted }]}>Showing last saved submissions.</Text>}</View>;
  if (!local && remote.status === 'loading') return <Page>{header}<SkeletonList label="Loading submissions" /></Page>;
  return <PyqList data={items} header={header} keyOf={(item) => item.id} render={(item) => <SubmissionCard item={item} />} empty={remote.status === 'loading' ? <SkeletonList label="Loading submissions" /> : remote.status === 'unavailable' ? <View style={{ gap: spacing.md }}><EmptyState icon="cloud-offline-outline" message="Could not load your submissions. Check your connection." /><ProfileButton label="Try again" onPress={retry} /></View> : <EmptyState icon="document-text-outline" message="You have not submitted any papers yet." />} />;
}

function SubmissionCard({ item }: { item: Entry }) {
  const { colors, typography, spacing } = useTheme();
  const status = item.status === 'approved' ? 'Approved' : item.status === 'pending' ? 'Pending review' : 'Queued on device';
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.md }]}>
    <View style={[styles.icon, { backgroundColor: colors.paperSurface }]}><AppIcon name="document-text-outline" size={23} color={colors.paperInk} /></View>
    <View style={{ flex: 1, gap: spacing.xs }}><Text style={[typography.heading, { color: colors.text }]}>{item.name}</Text><Text style={[typography.label, { color: colors.muted }]}>{item.code} · {examLabels[item.exam]} · {item.year}</Text><Text style={[typography.label, { color: item.status === 'approved' ? colors.paperInk : colors.accent }]}>{status}</Text>{item.status === 'queued' && <Text style={[typography.body, { color: colors.muted, fontSize: 13 }]}>{item.failed ? 'Waiting to retry. Check your connection or upload setup.' : 'Waiting to sync.'}</Text>}</View>
  </View>;
}
const styles = StyleSheet.create({ card: { borderWidth: 1, borderRadius: 18, flexDirection: 'row', alignItems: 'center' }, icon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' } });
