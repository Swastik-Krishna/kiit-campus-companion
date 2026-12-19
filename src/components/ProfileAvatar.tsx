import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { getInitials } from '../utils/profile';

export function ProfileAvatar({ name, photoURL, size = 88 }: { name: string; photoURL: string; size?: number }) {
  const { colors, typography } = useTheme();
  const [failedURL, setFailedURL] = useState<string>();

  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.accentSurface }]}>
      {photoURL && failedURL !== photoURL ? (
        <Image accessibilityLabel="Profile photo" source={{ uri: photoURL }} style={{ width: size, height: size }} onError={() => setFailedURL(photoURL)} />
      ) : (
        <Text style={[size < 64 ? typography.heading : typography.displayCompact, { color: colors.accent }]}>{getInitials(name)}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
