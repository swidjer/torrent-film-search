import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import {
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  removeFriend,
  getFriends,
  getPendingRequests,
  getFriendshipStatus,
  getUserById,
  searchUsers,
} from '@/lib/db';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');
  const userId = searchParams.get('userId');

  if (action === 'search') {
    const query = searchParams.get('q') || '';
    if (!query) return NextResponse.json({ users: [] });
    const users = await searchUsers(query);
    return NextResponse.json({ users });
  }

  if (action === 'status' && userId) {
    const status = await getFriendshipStatus(session.user.id, userId);
    return NextResponse.json({ status });
  }

  if (action === 'pending') {
    const requests = await getPendingRequests(session.user.id);
    return NextResponse.json({ requests });
  }

  const friends = await getFriends(session.user.id);
  return NextResponse.json({ friends });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { action, friendId } = body;

  switch (action) {
    case 'send':
      await sendFriendRequest(session.user.id, friendId);
      return NextResponse.json({ success: true });
    case 'accept':
      await acceptFriendRequest(session.user.id, friendId);
      return NextResponse.json({ success: true });
    case 'reject':
      await rejectFriendRequest(session.user.id, friendId);
      return NextResponse.json({ success: true });
    case 'remove':
      await removeFriend(session.user.id, friendId);
      return NextResponse.json({ success: true });
    default:
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }
}
