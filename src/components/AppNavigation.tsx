import { Link, usePathname } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { destinations } from '../utils/destinations';
import { AppIcon } from './AppIcon';
import { LinkPressable } from './LinkPressable';

export function AppNavigation({ sidebar }: { sidebar: boolean }) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { colors, typography, spacing } = useTheme();

  return (
    <View
      role="navigation"
      accessibilityLabel="Main navigation"
      style={[
        styles.navigation,
        { backgroundColor: colors.surface, borderColor: colors.border },
        sidebar
          ? [styles.sidebar, { padding: spacing.md }]
          : [styles.tabs, { marginBottom: Math.max(insets.bottom, spacing.sm) }],
      ]}
    >
      {sidebar && (
        <View style={{ padding: spacing.md, marginBottom: spacing.md }}>
          <Text style={[typography.heading, { color: colors.text }]}>KIIT</Text>
          <Text style={[typography.body, { color: colors.muted }]}>Companion</Text>
        </View>
      )}

      {destinations.map(({ href, label, icon }) => {
        // Keep a section selected on its nested routes.
        const selected = pathname === href || (href !== '/' && pathname.startsWith(href + '/'));
        const color = selected ? colors.accent : colors.muted;

        return (
          <Link key={href} href={href} asChild>
            <LinkPressable
              accessibilityLabel={label}
              {...Platform.select({
                web: { 'aria-current': selected ? 'page' as const : undefined },
                default: { accessibilityState: { selected } },
              })}
              feedbackStyle={({ pressed }) => [
                styles.link,
                sidebar ? styles.sidebarLink : styles.tab,
                {
                  backgroundColor: selected ? colors.accentSurface : pressed ? colors.control : colors.surface,
                  gap: sidebar ? spacing.sm : spacing.xs,
                },
              ]}
            >
              <AppIcon name={icon} size={21} color={color} />
              <Text style={[sidebar ? typography.label : typography.tab, { color, textAlign: sidebar ? 'left' : 'center' }]}>
                {label}
              </Text>
            </LinkPressable>
          </Link>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  navigation: { gap: 4 },
  sidebar: { width: 224, borderRightWidth: 1 },
  tabs: { flexDirection: 'row', borderWidth: 1, borderRadius: 18, marginHorizontal: 8, padding: 5 },
  link: { borderRadius: 12, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  sidebarLink: { flexDirection: 'row', justifyContent: 'flex-start', paddingHorizontal: 16 },
  tab: { flex: 1, paddingVertical: 5 },
});
