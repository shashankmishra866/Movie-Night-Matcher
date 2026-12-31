import { QueryClientProvider } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router, Stack, ThemeProvider, useGlobalSearchParams, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { AuthProvider, useAuthStore } from '@/features/auth';
import { clearProfileCache } from '@/features/profile';
import {
  resolveInviteAction,
  shouldSkipDuplicateJoinNavigation,
  useRoomsStore,
} from '@/features/rooms';
import { queryClient } from '@/lib/query-client';
import { cinemaNavigationTheme, colors } from '@/theme';

void SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const status = useAuthStore((state) => state.status);
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const pendingInviteCode = useRoomsStore((state) => state.pendingInviteCode);
  const setPendingInviteCode = useRoomsStore((state) => state.setPendingInviteCode);
  const clearPendingInviteCode = useRoomsStore((state) => state.clearPendingInviteCode);

  const isAuthenticated = status === 'authenticated';
  const pathname = usePathname();
  const globalParams = useGlobalSearchParams<{ code?: string | string[] }>();
  const pathnameRef = useRef(pathname);
  const codeParamRef = useRef(globalParams.code);
  const previousUidRef = useRef<string | null>(uid);
  const lastHandledUrlRef = useRef<string | null>(null);
  const resumedCodeRef = useRef<string | null>(null);

  useEffect(() => {
    pathnameRef.current = pathname;
    codeParamRef.current = globalParams.code;
  }, [globalParams.code, pathname]);

  useEffect(() => {
    if (status !== 'initializing') {
      void SplashScreen.hideAsync();
    }
  }, [status]);

  // Clear owner-scoped profile caches on sign-out or account switch.
  useEffect(() => {
    const prevUid = previousUidRef.current;
    if (prevUid !== uid) {
      if (prevUid) {
        clearProfileCache(queryClient, prevUid);
      } else if (!uid) {
        clearProfileCache(queryClient);
      }
      previousUidRef.current = uid;
      resumedCodeRef.current = null;
    }
  }, [uid]);

  // Capture incoming invitation deep links without looping or duplicating navigation.
  useEffect(() => {
    if (status === 'initializing') {
      return;
    }

    const handleIncomingUrl = (url: string | null) => {
      if (!url || lastHandledUrlRef.current === url) {
        return;
      }
      const action = resolveInviteAction({ url, isAuthenticated });
      if (action.type === 'ignore') {
        return;
      }
      lastHandledUrlRef.current = url;
      if (action.type === 'store_pending') {
        setPendingInviteCode(action.code);
        return;
      }
      clearPendingInviteCode();
      if (
        shouldSkipDuplicateJoinNavigation({
          currentPathname: pathnameRef.current,
          currentCodeParam: codeParamRef.current,
          targetCode: action.code,
        })
      ) {
        return;
      }
      router.push({ pathname: '/rooms/join', params: { code: action.code } });
    };

    void Linking.getInitialURL().then(handleIncomingUrl);
    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleIncomingUrl(url);
    });
    return () => {
      subscription.remove();
    };
  }, [clearPendingInviteCode, isAuthenticated, setPendingInviteCode, status]);

  // Resume a preserved invitation exactly once after successful sign-in.
  useEffect(() => {
    if (!isAuthenticated || !pendingInviteCode) {
      return;
    }
    if (resumedCodeRef.current === pendingInviteCode) {
      return;
    }
    resumedCodeRef.current = pendingInviteCode;
    clearPendingInviteCode();
    if (
      shouldSkipDuplicateJoinNavigation({
        currentPathname: pathnameRef.current,
        currentCodeParam: codeParamRef.current,
        targetCode: pendingInviteCode,
      })
    ) {
      return;
    }
    router.push({ pathname: '/rooms/join', params: { code: pendingInviteCode } });
  }, [clearPendingInviteCode, isAuthenticated, pendingInviteCode]);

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
          name="profile"
          options={{
            headerShown: true,
            title: 'Profile & Lists',
            headerStyle: { backgroundColor: colors.background.canvas },
            headerTintColor: colors.text.primary,
            headerShadowVisible: false,
            animation: 'slide_from_right',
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
