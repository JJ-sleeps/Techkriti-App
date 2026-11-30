import { useState } from 'react';
import { KeyboardAvoidingView, Platform, TextInput, View } from 'react-native';

import { Button, Chip, Row, Screen, T } from '@/components/ui';
import { friendlyError, validateProfile } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { useSession } from '@/store/session';
import { font, radius, space, useTheme } from '@/theme';
import type { NewProfileInput } from '@/types';

const YEARS = ['1st', '2nd', '3rd', '4th', '5th', 'PG', 'Other'];
const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say'];

/** New user (no users/{uid} doc): same fields as the website's register form. */
export default function Onboarding() {
  const { c } = useTheme();
  const user = useSession((s) => s.user);
  const [f, setF] = useState<NewProfileInput>({ name: user?.name ?? '', phone: '', college: '', city: '', year: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof NewProfileInput) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function submit() {
    if (!user) return;
    const problem = validateProfile(f);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    try {
      await backend.createProfile(user, f);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen tabBar={false}>
        <T v="label" color={c.accent2}>
          One last step
        </T>
        <T v="h1">Tell us about you</T>
        <T v="body" dim>
          Signed in as {user?.email}. This creates your Techkriti ID, the same one the website uses.
        </T>

        <Field label="Full name" value={f.name} onChange={set('name')} />
        <Field label="Mobile number" value={f.phone} onChange={set('phone')} keyboard="phone-pad" />
        <Field label="College" value={f.college} onChange={set('college')} />
        <Field label="City" value={f.city} onChange={set('city')} />

        <View style={{ gap: space.sm }}>
          <T v="label" mute>
            Year of study
          </T>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {YEARS.map((y) => (
              <Chip key={y} label={y} active={f.year === y} onPress={() => set('year')(y)} />
            ))}
          </Row>
        </View>
        <View style={{ gap: space.sm }}>
          <T v="label" mute>
            Gender (optional)
          </T>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {GENDERS.map((g) => (
              <Chip key={g} label={g} active={f.gender === g} onPress={() => set('gender')(f.gender === g ? '' : g)} />
            ))}
          </Row>
        </View>
        <Field label="Campus Ambassador referral code (optional)" value={f.referredBy ?? ''} onChange={set('referredBy')} placeholder="CA-XXXX" />

        {error && (
          <T v="caption" color={c.danger}>
            {error}
          </T>
        )}
        <Button label="Create my Techkriti ID" loading={busy} onPress={submit} />
        <Button label="Use a different account" kind="ghost" onPress={() => backend.signOut()} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

function Field({
  label,
  value,
  onChange,
  keyboard,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  keyboard?: 'phone-pad';
  placeholder?: string;
}) {
  const { c } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <T v="label" mute>
        {label}
      </T>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        placeholder={placeholder}
        placeholderTextColor={c.textMute}
        accessibilityLabel={label}
        style={{
          color: c.text,
          fontFamily: font.bodyMed,
          fontSize: 16,
          minHeight: 50,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surface,
          paddingHorizontal: space.md,
        }}
      />
    </View>
  );
}
