import { useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { gradePoints } from '../config/grades';
import type { SavedSemester } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { parseSemesterNumber, validateSemesterCourses, type CourseDraft } from '../utils/semesterGrades';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';

type CourseRow = CourseDraft & { id: number };
const blank = (id: number): CourseRow => ({ id, name: '', credits: '', grade: '' });
const gradeGuide = Object.entries(gradePoints).map(([grade, points]) => `${grade}=${points}`).join(' · ');

export function SemesterEditor({ initial, defaultSemester, existing, onClose }: {
  initial?: SavedSemester; defaultSemester: number; existing: readonly SavedSemester[]; onClose: () => void;
}) {
  const { colors, spacing, typography } = useTheme();
  const { semesters } = useCampusData();
  const [semester, setSemester] = useState(String(initial?.semester ?? defaultSemester));
  const [rows, setRows] = useState<CourseRow[]>(() => initial?.courses.length ? initial.courses.map((course, id) => ({ id, name: course.name, credits: String(course.credits), grade: course.grade })) : [blank(0)]);
  const nextId = useRef(Math.max(1, initial?.courses.length ?? 0));
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { courses, issues, result } = validateSemesterCourses(rows);
  const selectedNumber = parseSemesterNumber(semester);
  const duplicate = !initial && selectedNumber !== undefined && existing.some((item) => item.semester === selectedNumber);
  const numberError = attempted && (selectedNumber === undefined || duplicate) ? duplicate ? 'This semester is already saved. Edit its card.' : 'Enter a positive whole semester number.' : undefined;

  function update(id: number, key: keyof CourseDraft, value: string) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, [key]: value } : row));
  }
  function addCourse() {
    const id = nextId.current++;
    setRows((current) => [...current, blank(id)]);
  }
  async function save() {
    if (busy) return;
    setAttempted(true);
    setError('');
    if (selectedNumber === undefined || duplicate || result?.status !== 'ok') return;
    setBusy(true);
    try {
      await semesters.save({ semester: selectedNumber, courses });
      onClose();
    } catch { setError('Could not save the semester on this device. Try again.'); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!initial || busy) return;
    setBusy(true);
    setError('');
    try { await semesters.remove(initial.semester); onClose(); }
    catch { setError('Could not remove the semester. Try again.'); }
    finally { setBusy(false); }
  }

  const previewMessage = result?.status === 'zero-credits' ? 'Total credits must be greater than zero.' : result?.status === 'out-of-range' ? 'The entered credits are too large.' : result?.status === 'empty' || !rows.length ? 'Add a course to calculate SGPA.' : 'Complete each course to calculate SGPA.';

  return <Page width="reading" keyboardShouldPersistTaps="handled">
    <Pressable accessibilityRole="button" accessibilityLabel="Back to CGPA" disabled={busy} onPress={onClose} style={({ pressed }) => [styles.back, { gap: spacing.sm, opacity: pressed ? 0.7 : 1 }]}><AppIcon name="arrow-back-outline" size={20} color={colors.accent} /><Text style={[typography.label, { color: colors.accent }]}>CGPA</Text></Pressable>
    <PageHeader title={initial ? `Edit semester ${initial.semester}` : 'Add semester'} description="Enter course credits and KIIT letter grades." />
    {!initial && <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md }]}>
      <Input label="Semester number" value={semester} onChange={setSemester} error={numberError} mode="numeric" disabled={busy} />
    </View>}
    <View accessibilityLiveRegion="polite" aria-live="polite" style={[styles.preview, { backgroundColor: colors.accentSurface, padding: spacing.lg, gap: spacing.xs }]}>
      <Text style={[typography.label, { color: colors.accent }]}>SGPA preview</Text>
      {result?.status === 'ok' ? <Text style={[typography.display, { color: colors.text }]}>{result.sgpa.toFixed(2)}</Text> : <Text style={[typography.body, { color: colors.text }]}>{previewMessage}</Text>}
      <Text style={[typography.label, { color: colors.muted }]}>{gradeGuide}</Text>
    </View>
    <View style={{ gap: spacing.md }}>
      <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Courses</Text>
      {rows.map((row, index) => {
        const issue = attempted ? issues.find((item) => item.index === index) : undefined;
        const number = index + 1;
        return <View key={row.id} style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border, padding: spacing.md, gap: spacing.md }]}>
          <View style={styles.heading}><Text style={[typography.heading, { color: colors.text }]}>Course {number}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Remove course ${number}`} disabled={busy} onPress={() => setRows((current) => current.filter((item) => item.id !== row.id))} style={({ pressed }) => [styles.remove, { backgroundColor: pressed ? colors.control : colors.surface }]}><AppIcon name="trash-outline" size={19} color={colors.accent} /><Text style={[typography.label, { color: colors.accent }]}>Remove</Text></Pressable></View>
          <Input label="Course name" accessibilityLabel={`Course name for course ${number}`} value={row.name} onChange={(value) => update(row.id, 'name', value)} error={issue?.name} disabled={busy} placeholder="e.g. Operating Systems" />
          <View style={[styles.fields, { gap: spacing.md }]}>
            <View style={styles.field}><Input label="Credits" accessibilityLabel={`Credits for course ${number}`} value={row.credits} onChange={(value) => update(row.id, 'credits', value)} error={issue?.credits} disabled={busy} mode="decimal" placeholder="4" /></View>
            <View style={styles.field}><Input label="Grade" accessibilityLabel={`Grade for course ${number}`} value={row.grade} onChange={(value) => update(row.id, 'grade', value.toUpperCase())} error={issue?.grade} disabled={busy} capitalise placeholder="A" /></View>
          </View>
        </View>;
      })}
      <ProfileButton label="Add course" disabled={busy} onPress={addCourse} />
    </View>
    {error && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{error}</Text>}
    {attempted && result?.status !== 'ok' && <Text accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>{previewMessage}</Text>}
    <View style={{ gap: spacing.sm }}>
      <View style={[styles.actions, { gap: spacing.sm }]}><ProfileButton primary label={busy ? 'Saving…' : 'Save semester'} disabled={busy} onPress={() => { void save(); }} /><ProfileButton label="Cancel" disabled={busy} onPress={onClose} /></View>
      <Text style={[typography.label, { color: colors.muted }]}>Results are saved on this device and sync when connected.</Text>
    </View>
    {initial && <View style={{ gap: spacing.sm }}>
      {!confirmDelete ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => setConfirmDelete(true)} style={styles.back}><Text style={[typography.label, { color: colors.error }]}>Delete semester</Text></Pressable> : <View style={[styles.panel, { padding: spacing.md, gap: spacing.sm, backgroundColor: colors.surface, borderColor: colors.error }]}>
        <Text style={[typography.body, { color: colors.text }]}>Remove semester {initial.semester} and its saved courses?</Text>
        <View style={[styles.actions, { gap: spacing.sm }]}><Pressable accessibilityRole="button" disabled={busy} onPress={() => { void remove(); }} style={[styles.remove, { paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.error }]}><Text style={[typography.label, { color: colors.error }]}>Confirm deletion</Text></Pressable><ProfileButton label="Keep semester" disabled={busy} onPress={() => setConfirmDelete(false)} /></View>
      </View>}
    </View>}
  </Page>;
}

function Input({ label, accessibilityLabel, value, onChange, error, mode = 'text', disabled, placeholder, capitalise }: {
  label: string; accessibilityLabel?: string; value: string; onChange: (value: string) => void; error?: string; mode?: 'text' | 'numeric' | 'decimal'; disabled?: boolean; placeholder?: string; capitalise?: boolean;
}) {
  const { colors, typography, spacing } = useTheme();
  const errorId = `semester-${(accessibilityLabel ?? label).replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`;
  return <View style={{ gap: spacing.xs }}>
    <Text style={[typography.label, { color: colors.text }]}>{label}</Text>
    <TextInput accessibilityLabel={accessibilityLabel ?? label} editable={!disabled} value={value} onChangeText={onChange} inputMode={mode} autoCorrect={false} autoCapitalize={capitalise ? 'characters' : 'none'} placeholder={placeholder} placeholderTextColor={colors.muted}
      {...Platform.select({ web: { 'aria-invalid': !!error, 'aria-describedby': error ? errorId : undefined }, default: { accessibilityHint: error } })}
      style={[styles.input, typography.body, { backgroundColor: colors.background, color: colors.text, borderColor: error ? colors.error : colors.inputBorder, paddingHorizontal: spacing.sm }]} />
    {error && <Text nativeID={errorId} accessibilityRole="alert" style={[typography.label, { color: colors.error }]}>{error}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  panel: { borderWidth: 1, borderRadius: 18 },
  preview: { borderRadius: 20 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  fields: { flexDirection: 'row', flexWrap: 'wrap' },
  field: { flex: 1, minWidth: 100 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  remove: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 12, paddingHorizontal: 6 },
});
