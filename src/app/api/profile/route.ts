import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getUserById, updateProfile } from '@/lib/db';

export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await getUserById(session.user.id);
  if (!user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  return NextResponse.json({
    id: user.id,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
    bio: user.bio,
    torrserver_url: user.torrserver_url,
    torrserver_login: user.torrserver_login,
    torrserver_password: user.torrserver_password,
    created_at: user.created_at,
  });
}

export async function PUT(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  const { avatar, bio, torrserver_url, torrserver_login, torrserver_password } = body;

  const updates: { avatar?: string | null; bio?: string | null; torrserver_url?: string | null; torrserver_login?: string | null; torrserver_password?: string | null } = {};

  if (avatar !== undefined) {
    if (avatar === null || (typeof avatar === 'string' && avatar.length <= 5000000)) {
      updates.avatar = avatar;
    } else {
      return NextResponse.json({ error: 'Avatar too long' }, { status: 400 });
    }
  }

  if (bio !== undefined) {
    if (bio === null || (typeof bio === 'string' && bio.length <= 500)) {
      updates.bio = bio;
    } else {
      return NextResponse.json({ error: 'Bio too long (max 500 chars)' }, { status: 400 });
    }
  }

  if (torrserver_url !== undefined) {
    if (torrserver_url === null || (typeof torrserver_url === 'string' && torrserver_url.length <= 500)) {
      updates.torrserver_url = torrserver_url;
    } else {
      return NextResponse.json({ error: 'Torrserver URL too long' }, { status: 400 });
    }
  }

  if (torrserver_login !== undefined) {
    if (torrserver_login === null || (typeof torrserver_login === 'string' && torrserver_login.length <= 200)) {
      updates.torrserver_login = torrserver_login;
    } else {
      return NextResponse.json({ error: 'Torrserver login too long' }, { status: 400 });
    }
  }

  if (torrserver_password !== undefined) {
    if (torrserver_password === null || (typeof torrserver_password === 'string' && torrserver_password.length <= 200)) {
      updates.torrserver_password = torrserver_password;
    } else {
      return NextResponse.json({ error: 'Torrserver password too long' }, { status: 400 });
    }
  }

  await updateProfile(session.user.id, updates);

  return NextResponse.json({ success: true });
}
