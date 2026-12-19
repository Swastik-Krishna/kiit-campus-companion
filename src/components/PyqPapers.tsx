import { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { CatalogSubject, ExamType, Pyq } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { examLabels, groupPapers, normalizePaperLink, paperTitle, paperEditionLabel } from '../utils/pyqs';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { PyqBack, PyqList, PyqSearch } from './PyqLayout';
import { SkeletonList } from './Skeleton';

type Row = { kind: 'year'; year: number } | { kind: 'paper'; paper: Pyq; label: string };

export function PyqPapers({ code, exam }: { code?: string; exam?: string }) {
  const { catalog } = useCampusData();
  const subjects = useCampusRecordCollection(catalog.subjects);
  const subject = subjects.items.find((item) => item.subjectCode === code);
  if (subjects.status === 'loading') return <Page><PyqBack /><SkeletonList label="Loading papers" /></Page>;
  if (!subject || (exam !== 'mid' && exam !== 'end')) return <Page><PyqBack /><EmptyState icon="book-outline" message="Choose an available subject and exam to view papers." /></Page>;
  return <PaperList key={`${subject.subjectCode}:${exam}`} subject={subject} exam={exam} />;
}

function PaperList({ subject, exam }: { subject: CatalogSubject; exam: ExamType }) {
  const { colors, spacing, typography } = useTheme();
  const { catalog } = useCampusData();
  const resource = useMemo(() => catalog.papers(subject, exam), [catalog, subject, exam]);
  const state = useCampusRecordCollection(resource);
  const [search, setSearch] = useState('');
  useEffect(() => { void resource.refresh().catch(() => {}); }, [resource]);
  const groups = groupPapers(state.items, search);
  const rows: Row[] = groups.flatMap(({ year, papers }) => [
    { kind: 'year' as const, year },
    ...papers.map((paper, index) => ({ kind: 'paper' as const, paper, label: paperEditionLabel(paper, index + 1) })),
  ]);
  const header = <View style={{ gap: spacing.md }}>
    <PyqBack href={{ pathname: '/pyqs/subject', params: { code: subject.subjectCode } }} label="Subject" />
    <PageHeader title={examLabels[exam] + ' papers'} description={`${subject.name} · ${subject.subjectCode}`} />
    <PyqSearch label="Search year or term" value={search} onChange={setSearch} />
    {state.status === 'ready' && state.cached && <Text style={[typography.label, { color: colors.muted }]}>Showing last saved papers.</Text>}
  </View>;
  if (state.status !== 'ready') return <Page>{header}{state.status === 'loading' ? <SkeletonList label="Loading question papers" /> : <View style={{ gap: spacing.md }}><EmptyState icon="cloud-offline-outline" message="Could not load question papers. Check your connection and try again." /><ProfileButton label="Try again" onPress={() => { void resource.refresh().catch(() => {}); }} /></View>}</Page>;
  return <PyqList data={rows} header={header} keyOf={(row) => row.kind === 'year' ? `year:${row.year}` : `paper:${row.paper.id}`} itemType={(row) => row.kind} render={(row) => row.kind === 'year' ? <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text, marginTop: spacing.sm }]}>{row.year}</Text> : <PaperCard key={row.paper.id} paper={row.paper} label={row.label} />} empty={<EmptyState icon="document-text-outline" message={search.trim() ? 'No papers match your search.' : 'No approved papers have been added for this exam yet.'} />} />;
}

function PaperCard({ paper, label }: { paper: Pyq; label: string }) {
  const { colors, spacing, typography } = useTheme();
  const { activity } = useCampusData();
  const [error, setError] = useState(false);
  async function open() {
    setError(false);
    const url = normalizePaperLink(paper.fileUrl);
    if (!url || paper.status !== 'approved') { setError(true); return; }
    try {
      await Linking.openURL(url);
      await activity.recordRecent({ kind: 'pyq', id: paper.id, title: paperTitle(paper), viewedAt: new Date().toISOString() }).catch(() => {});
    } catch { setError(true); }
  }
  return <View style={{ gap: spacing.xs }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`Open PDF ${paperTitle(paper)}, ${label}`} onPress={() => { void open(); }} style={({ pressed }) => [styles.card, { borderColor: colors.border, backgroundColor: pressed ? colors.accentSurface : colors.surface, padding: spacing.md, gap: spacing.md }]}>
      <View style={[styles.icon, { backgroundColor: colors.paperSurface }]}><AppIcon name="document-text-outline" size={24} color={colors.paperInk} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}><Text style={[typography.heading, { color: colors.text }]}>{label}</Text><Text style={[typography.label, { color: colors.muted }]}>{paper.subjectCode} · {examLabels[paper.examType]} · {paper.year}</Text></View>
      <View style={{ alignItems: 'center', gap: spacing.xs }}><AppIcon name="open-outline" size={21} color={colors.accent} /><Text style={[typography.label, { color: colors.accent }]}>Open PDF</Text></View>
    </Pressable>
    {error && <Text accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>Could not open this paper. Check your connection or the shared link.</Text>}
  </View>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1 },
  icon: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
