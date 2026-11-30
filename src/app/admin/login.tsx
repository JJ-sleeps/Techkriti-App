import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Button, Icon, Row, Screen, T } from '@/components/ui';
import { friendlyError } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { font, radius, space, useTheme } from '@/theme';

/** Same credentials as techkriti.org/admin (callable siteAdminLogin). */
export default function AdminLogin() {
  const { c } = useTheme();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await backend.adminLogin(username, password);
      // auth gate moves organiser accounts to /admin
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  const input = {
    color: c.text,
    fontFamily: font.bodyMed,
    fontSize: 16,
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surface,
    paddingHorizontal: space.md,
  };

  return (
    <Screen tabBar={false}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={space.sm}>
          <Icon name="shield-checkmark" color={c.admin} />
          <T v="h1">Organiser login</T>
        </Row>
        <T v="title" color={c.accent} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
          Cancel
        </T>
      </Row>
      <T v="body" dim>
        Use your techkriti.org admin username and password. You’ll be signed out of your participant account while in organiser mode.
      </T>
      <View style={{ gap: space.sm }}>
        <T v="label" mute>
          Username
        </T>
        <TextInput value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} accessibilityLabel="Username" style={input} />
      </View>
      <View style={{ gap: space.sm }}>
        <T v="label" mute>
          Password
        </T>
        <TextInput
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          accessibilityLabel="Password"
          onSubmitEditing={submit}
          style={input}
        />
      </View>
      {error && (
        <T v="caption" color={c.danger}>
          {error}
        </T>
      )}
      <Button label="Sign in as organiser" kind="danger" icon="log-in-outline" loading={busy} onPress={submit} />
      {backend.kind === 'demo' && (
        <T v="caption" mute center>
          Demo mode: users superadmin / admin / volunteer, password “demo”.
        </T>
      )}
    </Screen>
  );
}
