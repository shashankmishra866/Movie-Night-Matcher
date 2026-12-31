import { z } from 'zod';

const portSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, 'Port must be a numeric string')
  .transform((value) => Number.parseInt(value, 10))
  .refine((port) => port >= 1 && port <= 65535, 'Port must be between 1 and 65535');

const apiBaseUrlSchema = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value && value.length > 0 ? value.replace(/\/+$/, '') : undefined))
  .refine((value) => {
    if (!value) {
      return true;
    }
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'EXPO_PUBLIC_API_BASE_URL must be a valid http:// or https:// URL');

const publicEnvSchema = z.object({
  EXPO_PUBLIC_FIREBASE_API_KEY: z.string().trim().min(1, 'Missing EXPO_PUBLIC_FIREBASE_API_KEY'),
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: z
    .string()
    .trim()
    .min(1, 'Missing EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN'),
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: z
    .string()
    .trim()
    .min(1, 'Missing EXPO_PUBLIC_FIREBASE_PROJECT_ID'),
  EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: z
    .string()
    .trim()
    .min(1, 'Missing EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET'),
  EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: z
    .string()
    .trim()
    .min(1, 'Missing EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'),
  EXPO_PUBLIC_FIREBASE_APP_ID: z.string().trim().min(1, 'Missing EXPO_PUBLIC_FIREBASE_APP_ID'),
  EXPO_PUBLIC_USE_FIREBASE_EMULATORS: z
    .enum(['true', 'false'])
    .optional()
    .default('false')
    .transform((value) => value === 'true'),
  EXPO_PUBLIC_FIREBASE_EMULATOR_HOST: z.string().trim().min(1).optional().default('localhost'),
  EXPO_PUBLIC_API_BASE_URL: apiBaseUrlSchema,
  EXPO_PUBLIC_FIREBASE_AUTH_PORT: portSchema.optional().default(9099),
  EXPO_PUBLIC_FIREBASE_FIRESTORE_PORT: portSchema.optional().default(8080),
  EXPO_PUBLIC_FIREBASE_FUNCTIONS_PORT: portSchema.optional().default(5001),
});

export type PublicFirebaseEnv = z.infer<typeof publicEnvSchema>;

/**
 * Reads and validates public Expo Firebase client configuration.
 *
 * Security invariant: TMDB tokens or any backend secrets must NEVER be placed
 * in EXPO_PUBLIC_* variables. They belong strictly in `functions/.secret.local`
 * or Firebase Secret Manager.
 *
 * Note: Expo statically inlines `process.env.EXPO_PUBLIC_*` member accesses at
 * bundle time, so each key must be referenced literally here.
 */
export function getPublicFirebaseEnv(): PublicFirebaseEnv {
  const raw = {
    EXPO_PUBLIC_FIREBASE_API_KEY: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    EXPO_PUBLIC_FIREBASE_APP_ID: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
    EXPO_PUBLIC_USE_FIREBASE_EMULATORS: process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS,
    EXPO_PUBLIC_FIREBASE_EMULATOR_HOST: process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST,
    EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
    EXPO_PUBLIC_FIREBASE_AUTH_PORT: process.env.EXPO_PUBLIC_FIREBASE_AUTH_PORT,
    EXPO_PUBLIC_FIREBASE_FIRESTORE_PORT: process.env.EXPO_PUBLIC_FIREBASE_FIRESTORE_PORT,
    EXPO_PUBLIC_FIREBASE_FUNCTIONS_PORT: process.env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_PORT,
  };

  const result = publicEnvSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(
      `Invalid Firebase public environment configuration (${issues}). Copy .env.example to .env.local and restart Metro.`,
    );
  }

  return result.data;
}
