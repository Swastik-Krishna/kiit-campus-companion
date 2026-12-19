import type { PropsWithChildren } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';
import { useTheme } from '../theme/theme';
import { useResponsiveLayout } from '../utils/useResponsiveLayout';

type PageProps = PropsWithChildren<Pick<ScrollViewProps, 'keyboardShouldPersistTaps'> & {
  width?: 'reading' | 'wide';
}>;

export function Page({ children, keyboardShouldPersistTaps, width = 'wide' }: PageProps) {
  const { spacing } = useTheme();
  const { size } = useResponsiveLayout();
  const gutter = { phone: spacing.md, tablet: spacing.lg, desktop: spacing.xxl }[size];

  return (
    <ScrollView style={styles.scroll} keyboardShouldPersistTaps={keyboardShouldPersistTaps}>
      <View
        style={[
          styles.page,
          {
            maxWidth: width === 'reading' ? 800 : 1060,
            gap: size === 'phone' ? spacing.lg : spacing.xl,
            paddingHorizontal: gutter,
            paddingVertical: Math.max(gutter, spacing.lg),
          },
        ]}
      >
        {children}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  page: { alignSelf: 'center', width: '100%' },
});
