import { onCall, type CallableRequest } from 'firebase-functions/v2/https';

import type { VerifiedRequestAuth } from '../lib/types.js';
import { tmdbApiToken } from '../tmdb/config.js';
import {
  handleCloseRoom,
  handleCreateRoom,
  handleJoinRoomByCode,
  handleLeaveRoom,
  handleLoadMoreRoomMovies,
  handleStartRoomVoting,
  handleUpdateRoomSettings,
  loadHostWatchedMovieIds,
} from './handlers.js';

export { loadHostWatchedMovieIds };

const TMDB_CALLABLE_OPTIONS = {
  secrets: [tmdbApiToken],
  maxInstances: 5,
};
const ROOM_CALLABLE_OPTIONS = {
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

export const createRoom = onCall(TMDB_CALLABLE_OPTIONS, (request) => {
  return handleCreateRoom(toAuth(request), request.data, tmdbApiToken.value());
});

export const joinRoomByCode = onCall(ROOM_CALLABLE_OPTIONS, (request) => {
  return handleJoinRoomByCode(toAuth(request), request.data);
});

export const startRoomVoting = onCall(ROOM_CALLABLE_OPTIONS, (request) => {
  return handleStartRoomVoting(toAuth(request), request.data);
});

export const updateRoomSettings = onCall(ROOM_CALLABLE_OPTIONS, (request) => {
  return handleUpdateRoomSettings(toAuth(request), request.data);
});

export const loadMoreRoomMovies = onCall(TMDB_CALLABLE_OPTIONS, (request) => {
  return handleLoadMoreRoomMovies(toAuth(request), request.data, tmdbApiToken.value());
});

export const leaveRoom = onCall(ROOM_CALLABLE_OPTIONS, (request) => {
  return handleLeaveRoom(toAuth(request), request.data);
});

export const closeRoom = onCall(ROOM_CALLABLE_OPTIONS, (request) => {
  return handleCloseRoom(toAuth(request), request.data);
});
