/**
 * Transport-independent authenticated caller context shared by Firebase onCall
 * wrappers and the Vercel HTTP API router.
 */
export interface VerifiedRequestAuth {
  uid: string;
  isAnonymous: boolean;
  name?: string | null;
}
