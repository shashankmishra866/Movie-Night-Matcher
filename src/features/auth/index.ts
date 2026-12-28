export { AuthProvider } from './AuthProvider';
export { AuthHeader } from './components/AuthHeader';
export { extractAuthErrorCode, getAuthErrorMessage } from './errors';
export {
  forgotPasswordSchema,
  guestSchema,
  linkGuestToEmailSchema,
  signInSchema,
  signUpSchema,
  type ForgotPasswordInput,
  type GuestInput,
  type LinkGuestToEmailInput,
  type SignInInput,
  type SignUpInput,
} from './schemas';
export {
  continueAsGuest,
  linkGuestToEmail,
  sendPasswordReset,
  signInWithEmail,
  signOutUser,
  signUpWithEmail,
  subscribeToAuthState,
} from './service';
export { toAuthUserSnapshot, useAuthStore, type AuthStatus, type AuthUserSnapshot } from './store';
