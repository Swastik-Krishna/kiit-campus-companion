import { Link } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { CatalogSubject } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { examLabels, searchSubjects } from '../utils/pyqs';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { LinkPressable } from './LinkPressable';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { useProfile } from './ProfileProvider';
import { PyqBack, PyqList, PyqSearch } from './PyqLayout';
import { SkeletonList } from './Skeleton';

export function PyqSubjects() {
  const { colors, spacing, typography } = useTheme();
  const { catalog, group } = useCampusData();
  const { state: profileState } = useProfile();
  const profile = profileState.status === 'ready' ? profileState.profile : null;
  const state = useCampusRecordCollection(catalog.subjects);
  const [search, setSearch] = useState('');
  const subjects = searchSubjects(state.items, search);
  const header = <View style={{ gap: spacing.md }}>
    <PageHeader title="PYQs" description={`${group.branch} · Year ${profile?.year ?? ''} · Semester ${group.semester}`} />
    <PyqSearch value={search} onChange={setSearch} label="Search subjects" />
    <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Your subjects</Text>
    {state.status === 'ready' && state.cached && <Text style={[typography.label, { color: colors.muted }]}>Showing last saved subjects.</Text>}
  </View>;
  if (state.status !== 'ready') return <Page>{header}{state.status === 'loading' ? <SkeletonList label="Loading subjects" /> : <View style={{ gap: spacing.md }}><EmptyState icon="cloud-offline-outline" message="Could not load your subjects. Check your connection and try again." /><ProfileButton label="Try again" onPress={() => { void catalog.subjects.refresh().catch(() => {}); }} /></View>}</Page>;
  return <PyqList data={subjects} header={header} keyOf={(subject) => subject.subjectCode} render={(subject) => <SubjectCard subject={subject} />} empty={<EmptyState icon="book-outline" message={search.trim() ? 'No subjects match your search.' : 'No subjects have been added for your branch and semester yet.'} />} />;
}

function SubjectCard({ subject }: { subject: CatalogSubject }) {
  const { colors, spacing, typography } = useTheme();
  return <Link href={{ pathname: '/pyqs/subject', params: { code: subject.subjectCode } }} asChild>
    <LinkPressable accessibilityLabel={`${subject.name}, ${subject.subjectCode}`} feedbackStyle={({ pressed }) => [styles.card, { padding: spacing.md, gap: spacing.md, borderColor: colors.border, backgroundColor: pressed ? colors.accentSurface : colors.surface }]}>
      <View style={[styles.icon, { backgroundColor: colors.paperSurface }]}><AppIcon name="book-outline" size={22} color={colors.paperInk} /></View>
      <View style={{ flex: 1, minWidth: 0, gap: spacing.xs }}>
        <Text style={[typography.heading, { color: colors.text }]}>{subject.name}</Text>
        <Text style={[typography.label, { color: colors.muted }]}>{subject.subjectCode} · {subject.credits} {subject.credits === 1 ? 'credit' : 'credits'}</Text>
      </View>
      <AppIcon name="chevron-forward" size={20} color={colors.accent} />
    </LinkPressable>
  </Link>;
}

export function PyqSubject({ code }: { code?: string }) {
  const { colors, spacing, typography } = useTheme();
  const { catalog } = useCampusData();
  const state = useCampusRecordCollection(catalog.subjects);
  const subject = state.items.find((item) => item.subjectCode === code);
  return <Page width="reading">
    <PyqBack />
    {state.status === 'loading' ? <SkeletonList label="Loading subject" /> : !subject ? <EmptyState icon="book-outline" message="This subject is unavailable for your current branch and semester." /> : <>
      <PageHeader title={subject.name} description={`${subject.subjectCode} · Semester ${subject.semester}`} />
      <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Choose exam</Text>
      <View style={{ gap: spacing.md }}>
        {(['mid', 'end'] as const).map((exam) => <Link key={exam} href={{ pathname: '/pyqs/papers', params: { code: subject.subjectCode, exam } }} asChild>
          <LinkPressable accessibilityLabel={examLabels[exam]} feedbackStyle={({ pressed }) => [styles.card, { padding: spacing.lg, gap: spacing.md, backgroundColor: pressed ? colors.accentSurface : colors.surface, borderColor: colors.border }]}>
            <View style={[styles.icon, { backgroundColor: colors.accentSurface }]}><AppIcon name="documents-outline" size={22} color={colors.accent} /></View>
            <View style={{ flex: 1, minWidth: 0 }}><Text style={[typography.heading, { color: colors.text }]}>{examLabels[exam]}</Text><Text style={[typography.body, { color: colors.muted }]}>Previous-year papers</Text></View>
            <AppIcon name="chevron-forward" size={20} color={colors.accent} />
          </LinkPressable>
        </Link>)}
      </View>
    </>}
  </Page>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1 },
  icon: { height: 48, width: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
