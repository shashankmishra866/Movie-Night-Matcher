import { describe, expect, it, jest } from '@jest/globals';
import { render } from '@testing-library/react-native';

import { ParticipantList } from '@/features/rooms/components/ParticipantList';
import { RoomStatusBadge } from '@/features/rooms/components/RoomStatusBadge';
import type { RoomParticipant } from '@/features/rooms/types';

jest.mock('lucide-react-native', () => ({
  Crown: () => null,
  UserRound: () => null,
  Users: () => null,
}));

const participants: RoomParticipant[] = [
  {
    uid: 'u1',
    displayName: 'Alex',
    isAnonymous: false,
    role: 'host',
    status: 'active',
    votedCount: 4,
    joinedAtMs: 100,
    lastActiveAtMs: 200,
  },
  {
    uid: 'u2',
    displayName: 'Sam',
    isAnonymous: true,
    role: 'member',
    status: 'active',
    votedCount: 2,
    joinedAtMs: 150,
    lastActiveAtMs: 210,
  },
  {
    uid: 'u3',
    displayName: 'Departed User',
    isAnonymous: false,
    role: 'member',
    status: 'left',
    votedCount: 1,
    joinedAtMs: 180,
    lastActiveAtMs: 190,
  },
];

describe('Room UI components', () => {
  it('renders RoomStatusBadge labels for all lifecycle states', async () => {
    const lobby = await render(<RoomStatusBadge status="lobby" />);
    expect(lobby.getByText('LOBBY')).toBeTruthy();

    const voting = await render(<RoomStatusBadge status="voting" />);
    expect(voting.getByText('VOTING OPEN')).toBeTruthy();

    const closed = await render(<RoomStatusBadge status="closed" />);
    expect(closed.getByText('CLOSED')).toBeTruthy();

    const expired = await render(<RoomStatusBadge status="expired" />);
    expect(expired.getByText('EXPIRED')).toBeTruthy();
  });

  it('renders active participants only with count / max and HOST/GUEST badges', async () => {
    const { getByText, queryByText } = await render(
      <ParticipantList
        participants={participants}
        activeCount={2}
        maxParticipants={12}
        currentUid="u1"
        movieCount={12}
      />,
    );

    expect(getByText('2 / 12')).toBeTruthy();
    expect(getByText('Alex (You)')).toBeTruthy();
    expect(getByText('HOST')).toBeTruthy();
    expect(getByText('Sam')).toBeTruthy();
    expect(getByText('GUEST')).toBeTruthy();
    expect(queryByText('Departed User')).toBeNull();
  });
});
