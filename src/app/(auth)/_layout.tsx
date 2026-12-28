import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background.canvas },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="sign-in" />
      <Stack.Screen
        name="sign-up"
        options={{
          headerShown: true,
          title: 'Create Account',
          headerStyle: { backgroundColor: colors.background.canvas },
          headerTintColor: colors.text.primary,
          headerShadowVisible: false,
        }}
      />
      <Stack.Screen
        name="forgot-password"
        options={{
          headerShown: true,
          title: 'Reset Password',
          headerStyle: { backgroundColor: colors.background.canvas },
          headerTintColor: colors.text.primary,
          headerShadowVisible: false,
        }}
      />
    </Stack>
  );
}
