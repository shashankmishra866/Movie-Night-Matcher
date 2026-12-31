import { onCall, type CallableRequest } from 'firebase-functions/v2/https';

import type { VerifiedRequestAuth } from '../lib/types.js';
import { handleCastVote } from './handlers.js';

const MATCHING_CALLABLE_OPTIONS = {
  maxInstances: 5,
};

function toAuth(request: CallableRequest<unknown>): VerifiedRequestAuth | null {
  if (!request.auth?.uid) {
    return null;
  }
  return {
    uid: request.auth.uid,
    isAnonymous: request.auth.token.firebase?.sign_in_provider === 'anonymous',
    name: typeof request.auth.token.name === 'string' ? request.auth.token.name : null,
  };
}

export const castVote = onCall(MATCHING_CALLABLE_OPTIONS, (request) => {
  return handleCastVote(toAuth(request), request.data);
});
