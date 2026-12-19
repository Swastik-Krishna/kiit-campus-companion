import { FlashList } from '@shopify/flash-list';
import { Link, type Href } from 'expo-router';
import type { ReactNode, ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { useResponsiveLayout } from '../utils/useResponsiveLayout';
import { AppIcon } from './AppIcon';
import { LinkPressable } from './LinkPressable';

export function PyqBack({ href = '/pyqs', label = 'PYQs' }: { href?: Href; label?: string }) {
  const { colors, typography, spacing } = useTheme();
  return <Link href={href} asChild><LinkPressable accessibilityLabel={`Back to ${label}`} feedbackStyle={({ pressed }) => [styles.back, { gap: spacing.sm, opacity: pressed ? 0.7 : 1 }]}><AppIcon name="arrow-back-outline" size={20} color={colors.accent} /><Text style={[typography.label, { color: colors.accent }]}>{label}</Text></LinkPressable></Link>;
}

export function PyqAction({ href, label, icon, primary }: { href: Href; label: string; icon?: ComponentProps<typeof AppIcon>['name']; primary?: boolean }) {
  const { colors, typography, spacing } = useTheme();
  return <Link href={href} asChild><LinkPressable accessibilityLabel={label} feedbackStyle={({ pressed }) => [styles.action, { gap: spacing.sm, backgroundColor: pressed ? colors.accentSurface : primary ? colors.accent : colors.surface, borderColor: primary ? colors.accent : colors.border, paddingHorizontal: spacing.md }]}>
    {({ pressed }) => {
      const color = primary && !pressed ? colors.background : colors.accent;
      return <>{icon && <AppIcon name={icon} size={18} color={color} />}<Text style={[typography.label, { color }]}>{label}</Text></>;
    }}
  </LinkPressable></Link>;
}

export function PyqSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  const { colors, spacing, typography } = useTheme();
  return <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border, paddingHorizontal: spacing.md, gap: spacing.sm }]}>
    <AppIcon name="search-outline" size={20} color={colors.muted} />
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={label} placeholderTextColor={colors.muted} autoCapitalize="none" autoCorrect={false} style={[typography.body, { color: colors.text, flex: 1, minHeight: 48 }]} />
    {!!value && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => onChange('')} style={styles.clear}><AppIcon name="close-circle-outline" size={21} color={colors.muted} /></Pressable>}
  </View>;
}

export function PyqList<T>({ data, header, empty, keyOf, render, itemType }: { data: T[]; header: ReactNode; empty?: ReactNode; keyOf: (item: T) => string; render: (item: T) => ReactNode; itemType?: (item: T) => string }) {
  const { spacing } = useTheme();
  const { size } = useResponsiveLayout();
  const gutter = { phone: spacing.md, tablet: spacing.lg, desktop: spacing.xxl }[size];
  return <View style={styles.list}>
    <FlashList data={data} keyExtractor={keyOf} getItemType={itemType} renderItem={({ item }) => <>{render(item)}</>} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: Math.max(gutter, spacing.lg), paddingBottom: spacing.xl }}
      ListHeaderComponent={<View style={{ marginBottom: spacing.md }}>{header}</View>} ListEmptyComponent={empty ? <View>{empty}</View> : undefined} ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />} />
  </View>;
}

const styles = StyleSheet.create({
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  action: { minHeight: 46, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1 },
  clear: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  list: { width: '100%', maxWidth: 1060, alignSelf: 'center', flex: 1 },
});
