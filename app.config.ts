/// <reference types="node" />
import { existsSync } from 'node:fs';

import type { ConfigContext, ExpoConfig } from 'expo/config';

// Firebase native plugins are only added once google-services.json is in the repo root
// (download it from the Firebase console for org.techkriti.app). Until then the app
// builds and runs with the demo backend.
const hasAndroidFirebase = existsSync('./google-services.json');
const hasIosFirebase = existsSync('./GoogleService-Info.plist');

export default ({ config }: ConfigContext): ExpoConfig => {
  const plugins = [...(config.plugins ?? [])];
  if (hasAndroidFirebase || hasIosFirebase) {
    plugins.push(
      '@react-native-firebase/app',
      '@react-native-firebase/auth',
      ['expo-build-properties', { ios: { useFrameworks: 'static' } }],
      '@react-native-google-signin/google-signin',
    );
  }
  return {
    ...(config as ExpoConfig),
    plugins,
    android: {
      ...config.android,
      ...(hasAndroidFirebase && { googleServicesFile: './google-services.json' }),
      config: {
        ...config.android?.config,
        googleMaps: { apiKey: process.env.GOOGLE_MAPS_ANDROID_KEY },
      },
    },
    ios: {
      ...config.ios,
      ...(hasIosFirebase && { googleServicesFile: './GoogleService-Info.plist' }),
    },
  };
};
