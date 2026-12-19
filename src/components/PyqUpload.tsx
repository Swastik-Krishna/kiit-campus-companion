import { getDocumentAsync, type DocumentPickerAsset } from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ExamType } from '../models/CampusRecords';
import { useTheme } from '../theme/theme';
import { createPaperDetails, examLabels, maxPdfBytes, normalizePaperLink, parsePaperYear } from '../utils/pyqs';
import { useCampusRecordCollection } from '../utils/useCampusCollection';
import { AppIcon } from './AppIcon';
import { useCampusData } from './CampusDataProvider';
import { EmptyState } from './EmptyState';
import { Page } from './Page';
import { PageHeader } from './PageHeader';
import { ProfileButton } from './ProfileButton';
import { PyqBack } from './PyqLayout';
import { SkeletonList } from './Skeleton';

export function PyqUpload({ code, exam }: { code?: string; exam?: string }) {
  const { colors, typography, spacing } = useTheme();
  const { catalog, submissions } = useCampusData();
  const subjects = useCampusRecordCollection(catalog.subjects);
  const router = useRouter();
  const [selected, setSelected] = useState(code ?? '');
  const [examType, setExamType] = useState<ExamType | undefined>(exam === 'mid' || exam === 'end' ? exam : undefined);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [mode, setMode] = useState<'link' | 'file'>('link');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<DocumentPickerAsset>();
  const [choosing, setChoosing] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const subject = subjects.items.find((item) => item.subjectCode === selected);

  async function chooseFile() {
    setError('');
    // The web picker must open from a click, and some browsers never report cancellation.
    if (Platform.OS !== 'web') setChoosing(true);
    try {
      const result = await getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false, base64: false });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!/\.pdf$/i.test(asset.name) && asset.mimeType !== 'application/pdf') { setError('Choose a PDF file.'); return; }
      if (asset.size !== undefined && (!asset.size || asset.size > maxPdfBytes)) { setError('Choose a PDF no larger than 10 MB.'); return; }
      setFile(asset);
    } catch { setError('Could not choose a PDF. Try again.'); }
    finally { if (Platform.OS !== 'web') setChoosing(false); }
  }

  async function submit() {
    if (busy || choosing) return;
    setError('');
    const validYear = parsePaperYear(year);
    if (!subject || !examType) { setError('Select a subject and exam type.'); return; }
    if (validYear === undefined) { setError('Enter a valid four-digit exam year.'); return; }
    const url = mode === 'link' ? normalizePaperLink(link) : undefined;
    if (mode === 'link' && !url) { setError('Enter a valid HTTPS PDF or Google Drive link.'); return; }
    if (mode === 'file' && !file) { setError('Choose a PDF file.'); return; }
    setBusy(true);
    try {
      const details = createPaperDetails(subject, examType, validYear);
      if (mode === 'link' && url) await submissions.submit(details, { kind: 'link', url });
      else if (file) await submissions.submit(details, { kind: 'file', asset: file });
      router.replace('/pyqs/submissions');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save your submission. Try again.'); }
    finally { setBusy(false); }
  }

  return <Page width="reading" keyboardShouldPersistTaps="handled">
    <PyqBack />
    <PageHeader title="Upload PYQ" description="Submit a previous-year paper for administrator review." />
    {subjects.status === 'loading' ? <SkeletonList label="Loading upload subjects" /> : !subjects.items.length ? <EmptyState icon="book-outline" message="Your subject catalog is currently unavailable. Visit PYQs to refresh subjects." /> : <>
      <View style={[styles.panel, { padding: spacing.md, gap: spacing.md, backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[typography.label, { color: colors.text }]}>Subject</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Select subject" accessibilityState={{ expanded: selecting, disabled: busy }} disabled={busy} onPress={() => setSelecting((value) => !value)} style={[styles.select, { borderColor: colors.inputBorder, backgroundColor: colors.background, paddingHorizontal: spacing.md }]}>
          <Text style={[typography.body, { color: subject ? colors.text : colors.muted, flex: 1 }]}>{subject ? `${subject.name} · ${subject.subjectCode}` : 'Choose a subject'}</Text><AppIcon name={selecting ? 'chevron-up' : 'chevron-down'} size={20} color={colors.accent} />
        </Pressable>
        {selecting && <View style={{ gap: spacing.xs }}>{subjects.items.map((item) => <Pressable key={item.subjectCode} accessibilityRole="button" accessibilityLabel={`Select ${item.name}`} onPress={() => { setSelected(item.subjectCode); setSelecting(false); }} style={[styles.option, { backgroundColor: item.subjectCode === selected ? colors.accentSurface : colors.control, padding: spacing.sm }]}><Text style={[typography.body, { color: colors.text }]}>{item.name} · {item.subjectCode}</Text></Pressable>)}</View>}
        <Text style={[typography.label, { color: colors.text }]}>Exam type</Text>
        <View style={styles.choices}>{(['mid', 'end'] as const).map((type) => <Choice key={type} selected={examType === type} label={examLabels[type]} disabled={busy} onPress={() => setExamType(type)} />)}</View>
        <Text style={[typography.label, { color: colors.text }]}>Exam year</Text>
        <TextInput accessibilityLabel="Exam year" editable={!busy} value={year} onChangeText={setYear} maxLength={4} inputMode="numeric" placeholder="YYYY" placeholderTextColor={colors.muted} style={[styles.input, typography.body, { borderColor: colors.inputBorder, color: colors.text, backgroundColor: colors.background, paddingHorizontal: spacing.md }]} />
      </View>
      <View style={[styles.panel, { padding: spacing.md, gap: spacing.md, backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text accessibilityRole="header" aria-level={2} style={[typography.title, { color: colors.text }]}>Paper source</Text>
        <View style={styles.choices}><Choice label="PDF or Drive link" selected={mode === 'link'} disabled={busy} onPress={() => setMode('link')} /><Choice label="PDF file" selected={mode === 'file'} disabled={busy || !submissions.configured} onPress={() => setMode('file')} /></View>
        {!submissions.configured && <Text style={[typography.body, { color: colors.muted }]}>Direct file uploads need Cloudinary setup. You can submit a public PDF or Google Drive link now.</Text>}
        {mode === 'link' ? <View style={{ gap: spacing.xs }}><Text style={[typography.label, { color: colors.text }]}>Public paper link</Text><TextInput accessibilityLabel="Public paper link" editable={!busy} value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} inputMode="url" placeholder="https://drive.google.com/..." placeholderTextColor={colors.muted} style={[styles.input, typography.body, { borderColor: colors.inputBorder, color: colors.text, backgroundColor: colors.background, paddingHorizontal: spacing.md }]} /><Text style={[typography.label, { color: colors.muted }]}>Enable viewing for anyone with the link before submitting.</Text></View> : <View style={{ gap: spacing.sm }}><ProfileButton label={choosing ? 'Choosing PDF…' : file ? 'Change PDF' : 'Choose PDF'} disabled={busy || choosing} onPress={() => { void chooseFile(); }} />{file && <Text style={[typography.body, { color: colors.text }]}>{file.name}{file.size ? ` · ${(file.size / 1_000_000).toFixed(2)} MB` : ''}</Text>}<Text style={[typography.label, { color: colors.muted }]}>PDF files up to 10 MB. Selected files are saved on this device until uploaded.</Text></View>}
      </View>
      {error && <Text accessibilityRole="alert" style={[typography.body, { color: colors.error }]}>{error}</Text>}
      <View style={{ gap: spacing.sm }}><ProfileButton primary label={busy ? 'Saving submission…' : 'Submit for review'} disabled={busy || choosing} onPress={() => { void submit(); }} /><Text style={[typography.label, { color: colors.muted }]}>Your submission is saved locally and sent when connected. It becomes visible to other students after approval.</Text></View>
    </>}
  </Page>;
}

function Choice({ label, selected, disabled, onPress }: { label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  const { colors, spacing, typography } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.choice, { borderColor: selected ? colors.accent : colors.border, backgroundColor: selected || pressed ? colors.accentSurface : colors.surface, opacity: disabled ? 0.5 : 1, paddingHorizontal: spacing.md }]}><Text style={[typography.label, { color: selected ? colors.accent : colors.text }]}>{label}</Text></Pressable>;
}

const styles = StyleSheet.create({
  panel: { borderRadius: 18, borderWidth: 1 },
  select: { borderRadius: 12, borderWidth: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  option: { borderRadius: 10, minHeight: 46, justifyContent: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 46, borderRadius: 12, borderWidth: 1, justifyContent: 'center' },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 12 },
});
