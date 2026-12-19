import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SavedSemester } from '../models/CampusRecords';
import type { SemesterState } from '../services/SemesterService';
import { useTheme } from '../theme/theme';
import { calculateSGPA, nextUnusedSemester, summarizeGrades, totalCredits } from '../utils/semesterGrades';
import { useResponsiveLayout } from '../utils/useResponsiveLayout';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { SemesterEditor } from './SemesterEditor';
import { SkeletonBlock, SkeletonList } from './Skeleton';

const creditFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const formatCredits = (credits: number) => Number.isFinite(credits) ? creditFormat.format(credits) : '—';

type Editing = { kind: 'new'; number: number } | { kind: 'existing'; semester: SavedSemester };

export function CGPACalculator() {
  const { colors, spacing, typography } = useTheme();
  const { showCardGrid } = useResponsiveLayout();
  const { semesters } = useCampusData();
  const [subscription, setSubscription] = useState<{ service: typeof semesters; state: SemesterState }>();
  const state: SemesterState = subscription?.service === semesters ? subscription.state : { status: 'loading', items: [], pending: [] };
  const [editing, setEditing] = useState<Editing>();
  useEffect(() => semesters.subscribeState((next) => setSubscription({ service: semesters, state: next })), [semesters]);
  const results = summarizeGrades(state.items);
  const openNew = () => setEditing({ kind: 'new', number: nextUnusedSemester(state.items) });

  if (editing) return <SemesterEditor key={editing.kind === 'existing' ? `saved:${editing.semester.semester}` : `new:${editing.number}`} initial={editing.kind === 'existing' ? editing.semester : undefined} defaultSemester={editing.kind === 'new' ? editing.number : editing.semester.semester} existing={state.items} onClose={() => setEditing(undefined)} />;

  return <Page>
    <PageHeader title="CGPA & SGPA" description="Track your semester results and overall academic progress." />
    {state.status === 'loading' ? <View accessibilityRole="progressbar" accessibilityLabel="Loading CGPA"><SkeletonBlock height={176} /></View> : <View style={[styles.hero, { backgroundColor: colors.hero, padding: spacing.lg, gap: spacing.lg }]} accessibilityLiveRegion="polite" aria-live="polite">
      <View style={styles.heroHeading}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Text style={[typography.label, { color: colors.heroSecondary }]}>Overall CGPA</Text>
          <Text style={[typography.display, styles.bigNumber, { color: colors.onHero }]}>{results.cgpa === undefined ? '—' : results.cgpa.toFixed(2)}</Text>
          <Text style={[typography.body, { color: colors.heroSecondary }]}>Credit-weighted across saved semesters</Text>
        </View>
        <View style={[styles.heroIcon, { backgroundColor: colors.heroControl }]}><AppIcon name="school-outline" size={27} color={colors.hero} /></View>
      </View>
      <View style={[styles.stats, { borderTopColor: colors.heroSecondary, paddingTop: spacing.md, gap: spacing.md }]}>
        <View style={styles.stat}><Text style={[typography.label, { color: colors.heroSecondary }]}>Latest SGPA</Text><Text style={[typography.title, { color: colors.onHero }]}>{results.latestSgpa === undefined ? '—' : results.latestSgpa.toFixed(2)}</Text></View>
        <View style={styles.stat}><Text style={[typography.label, { color: colors.heroSecondary }]}>Total credits</Text><Text style={[typography.title, { color: colors.onHero }]}>{state.items.length ? formatCredits(results.totalCredits) : '—'}</Text></View>
        <View style={styles.stat}><Text style={[typography.label, { color: colors.heroSecondary }]}>Semesters</Text><Text style={[typography.title, { color: colors.onHero }]}>{state.items.length}</Text></View>
      </View>
    </View>}
    <View style={{ gap: spacing.md }}>
      <View style={[styles.sectionHeader, { gap: spacing.sm }]}><Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Saved semesters</Text><ProfileButton primary label="Add semester" disabled={state.status === 'loading'} onPress={openNew} /></View>
      {state.status === 'loading' ? <SkeletonList label="Loading semesters" /> : <>
        {!!state.pending.length && <View style={[styles.sectionHeader, { gap: spacing.sm }]}>
          <Text accessibilityLiveRegion="polite" style={[typography.label, { color: colors.accent, flexShrink: 1 }]}>{state.pending.length} {state.pending.length === 1 ? 'semester change' : 'semester changes'} waiting to sync.</Text>
          <ProfileButton label="Sync now" onPress={() => { void semesters.refresh().catch(() => {}); }} />
        </View>}
        {state.status === 'ready' && state.cached && !state.pending.length && <Text style={[typography.label, { color: colors.muted }]}>Showing last saved semester results.</Text>}
        {state.status === 'unavailable' ? <View style={{ gap: spacing.md }}><EmptyState icon="cloud-offline-outline" message="Saved results are unavailable. You can add a semester on this device." /><ProfileButton label="Try again" onPress={() => { void semesters.refresh().catch(() => {}); }} /></View> : state.items.length ? <View style={[styles.cards, { gap: spacing.md }]}>{state.items.map((semester) => <SemesterCard key={semester.semester} semester={semester} wide={showCardGrid} pending={state.pending.includes(semester.semester)} onEdit={() => setEditing({ kind: 'existing', semester })} />)}</View> : <EmptyState icon="calculator-outline" message="No semesters saved yet. Add a semester to calculate your CGPA." />}
      </>}
    </View>
    <Text style={[typography.label, { color: colors.muted }]}>Unofficial estimate based on the courses and grades you enter.</Text>
  </Page>;
}

function SemesterCard({ semester, wide, pending, onEdit }: { semester: SavedSemester; wide: boolean; pending: boolean; onEdit: () => void }) {
  const { colors, spacing, typography } = useTheme();
  const result = calculateSGPA(semester.courses);
  const sgpa = result.status === 'ok' ? result.sgpa.toFixed(2) : '—';
  const count = semester.courses.length;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Edit semester ${semester.semester}, SGPA ${sgpa}`} onPress={onEdit} style={({ pressed }) => [styles.semesterCard, wide && styles.gridCard, { backgroundColor: pressed ? colors.accentSurface : colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.md }]}>
    <View style={styles.cardTop}>
      <View style={[styles.cardIcon, { backgroundColor: colors.gradeSurface }]}><AppIcon name="calculator-outline" size={22} color={colors.gradeInk} /></View>
      <View style={{ flex: 1, gap: spacing.xs }}><Text style={[typography.heading, { color: colors.text }]}>Semester {semester.semester}</Text><Text style={[typography.label, { color: colors.muted }]}>{count} {count === 1 ? 'course' : 'courses'} · {formatCredits(totalCredits(semester.courses))} credits</Text></View>
      <AppIcon name="chevron-forward" size={20} color={colors.accent} />
    </View>
    <View style={[styles.cardBottom, { borderTopColor: colors.border, paddingTop: spacing.md }]}><View style={{ flex: 1, gap: spacing.xs }}><Text style={[typography.label, { color: colors.muted }]}>SGPA</Text><Text style={[typography.displayCompact, { color: colors.text }]}>{sgpa}</Text></View><Text style={[typography.label, { color: pending ? colors.accent : colors.muted }]}>{pending ? 'Waiting to sync' : 'Saved'}</Text></View>
  </Pressable>;
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24 },
  heroHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  heroIcon: { width: 50, height: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  bigNumber: { fontSize: 48 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1 },
  stat: { flex: 1, minWidth: 75, gap: 4 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  cards: { flexDirection: 'row', flexWrap: 'wrap' },
  semesterCard: { borderWidth: 1, borderRadius: 18, flexBasis: '100%', flexGrow: 1, minWidth: 0 },
  gridCard: { flexBasis: '45%' },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardIcon: { width: 46, height: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  cardBottom: { flexDirection: 'row', alignItems: 'flex-end', borderTopWidth: 1, gap: 8 },
});
