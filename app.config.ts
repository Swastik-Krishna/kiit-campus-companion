import type { ConfigContext, ExpoConfig } from 'expo/config';

export default function configure({ config }: ConfigContext): ExpoConfig {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
  const suffix = '.apps.googleusercontent.com';
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON?.trim();
  const plugins = [...(config.plugins ?? [])];
  if (iosClientId?.endsWith(suffix)) {
    const iosUrlScheme = 'com.googleusercontent.apps.' + iosClientId.slice(0, -suffix.length);
    plugins.push(['@react-native-google-signin/google-signin', { iosUrlScheme }]);
  }
  return { ...config, name: config.name ?? 'KIIT Campus Companion', slug: config.slug ?? 'kiit-campus-companion', plugins,
    ...(googleServicesFile ? { android: { ...config.android, googleServicesFile } } : {}),
  };
}
