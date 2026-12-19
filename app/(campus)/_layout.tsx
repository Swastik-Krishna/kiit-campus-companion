import { Slot } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppNavigation } from '../../src/components/AppNavigation';
import { useAuth } from '../../src/components/AuthProvider';
import { CampusDataProvider } from '../../src/components/CampusDataProvider';
import { ProfileProvider } from '../../src/components/ProfileProvider';
import { ProfileGate } from '../../src/components/ProfileGate';
import { EventAlertProvider } from '../../src/components/EventAlertProvider';
import { RemindersProvider } from '../../src/components/RemindersProvider';
import { RouteGate } from '../../src/components/RouteGate';
import { firebaseProjectId } from '../../src/config/firebase';
import { useTheme } from '../../src/theme/theme';
import { useResponsiveLayout } from '../../src/utils/useResponsiveLayout';

export default function CampusLayout() {
  const auth = useAuth();
  return (
    <RouteGate requireUser>
      {auth.status === 'ready' && auth.user && (
        <ProfileProvider key={auth.user.uid} user={auth.user}>
          <ProfileGate>
            <CampusDataProvider uid={auth.user.uid}>
              <RemindersProvider owner={firebaseProjectId + ':' + auth.user.uid}>
                <EventAlertProvider uid={auth.user.uid}><CampusShell /></EventAlertProvider>
              </RemindersProvider>
            </CampusDataProvider>
          </ProfileGate>
        </ProfileProvider>
      )}
    </RouteGate>
  );
}

function CampusShell() {
  const { colors } = useTheme();
  const { showSidebar } = useResponsiveLayout();

  return (
    <SafeAreaView
      edges={showSidebar ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}
      style={[styles.shell, { backgroundColor: colors.background, flexDirection: showSidebar ? 'row' : 'column' }]}
    >
      {Platform.OS === 'web' && (
        <a
          href="#main-content"
          className="skip-link"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById('main-content')?.focus();
          }}
        >
          Skip to content
        </a>
      )}
      {showSidebar && <AppNavigation sidebar />}
      <View nativeID="main-content" role="main" tabIndex={-1} style={styles.content}>
        <Slot />
      </View>
      {!showSidebar && <AppNavigation sidebar={false} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  content: { flex: 1, minWidth: 0 },
});
