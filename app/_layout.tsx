import { useFonts } from 'expo-font';
import { Slot } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider } from '../src/components/AuthProvider';
import { ScreenSkeleton } from '../src/components/Skeleton';
import { ThemeProvider } from '../src/theme/ThemeProvider';
import { useTheme } from '../src/theme/theme';

export default function RootLayout() {
  return <ThemeProvider><ThemedLayout /></ThemeProvider>;
}

function ThemedLayout() {
  const { isDark, colors, ready } = useTheme();
  const [fontsLoaded, fontError] = useFonts({
    InterRegular: require('../assets/fonts/Inter-Regular.ttf'),
    InterSemiBold: require('../assets/fonts/Inter-SemiBold.ttf'),
    SpaceGroteskBold: require('../assets/fonts/SpaceGrotesk-Bold.ttf'),
  });
  const loading = !ready || (!fontsLoaded && !fontError);

  return (
    <SafeAreaProvider>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AuthProvider>
        <View style={[styles.root, { backgroundColor: colors.background }]}>
          <View style={styles.root} aria-hidden={loading || undefined} accessibilityElementsHidden={loading}>
            <Slot />
          </View>
          {loading && (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
              <ScreenSkeleton label="Loading KIIT Companion" />
            </View>
          )}
        </View>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
