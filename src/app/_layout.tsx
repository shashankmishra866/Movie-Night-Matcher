import { QueryClientProvider } from '@tanstack/react-query';
import { Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { AuthProvider, useAuthStore } from '@/features/auth';
import { queryClient } from '@/lib/query-client';
import { cinemaNavigationTheme, colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const status = useAuthStore((state) => state.status);
  const isAuthenticated = status === 'authenticated';

  useEffect(() => {
    if (status !== 'initializing') {
      void SplashScreen.hideAsync();
    }
  }, [status]);

  if (status === 'initializing') {
    return <LoadingScreen message="Checking your session..." />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background.canvas },
        animation: 'fade',
      }}
    >
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={isAuthenticated}>
        <Stack.Screen name="index" />
        <Stack.Screen
          name="rooms/index"
          options={{
            headerShown: true,
            title: 'Movie Rooms',
            headerStyle: { backgroundColor: colors.background.canvas },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="rooms/create"
          options={{
            headerShown: true,
            title: 'Create Room',
            headerStyle: { backgroundColor: colors.background.surface },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="rooms/join"
          options={{
            headerShown: true,
            title: 'Join Room',
            headerStyle: { backgroundColor: colors.background.surface },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="rooms/[roomId]/index"
          options={{
            headerShown: true,
            title: 'Room Lobby',
            headerStyle: { backgroundColor: colors.background.canvas },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="rooms/[roomId]/vote"
          options={{
            headerShown: true,
            title: 'Swipe Movies',
            headerStyle: { backgroundColor: colors.background.canvas },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="rooms/[roomId]/matches"
          options={{
            headerShown: true,
            title: 'Matches & Picks',
            headerStyle: { backgroundColor: colors.background.canvas },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="movie/[id]"
          options={{
            headerShown: true,
            title: 'Movie Details',
            headerStyle: { backgroundColor: colors.background.canvas },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="account"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Account',
            headerStyle: { backgroundColor: colors.background.surface },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="upgrade-account"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: 'Save Your Account',
            headerStyle: { backgroundColor: colors.background.surface },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen name="explore" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider value={cinemaNavigationTheme}>
            <StatusBar style="light" />
            <RootNavigator />
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.canvas,
  },
});
