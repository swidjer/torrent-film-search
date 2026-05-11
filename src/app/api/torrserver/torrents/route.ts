import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getUserById } from '@/lib/db';

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await getUserById(session.user.id);
  if (!user?.torrserver_url) {
    return NextResponse.json({ error: 'Torrserver not configured' }, { status: 400 });
  }

  try {
    const torrserverUrl = user.torrserver_url.replace(/\/$/, '');
    const headers: HeadersInit = {};
    if (user.torrserver_login && user.torrserver_password) {
      const authHeader = Buffer.from(`${user.torrserver_login}:${user.torrserver_password}`).toString('base64');
      headers['Authorization'] = `Basic ${authHeader}`;
    }

    const res = await fetch(`${torrserverUrl}/torrents`, { headers });
    if (!res.ok) {
      return NextResponse.json({ error: `Torrserver responded with ${res.status}` }, { status: 500 });
    }

    const data = await res.json();
    return NextResponse.json({ torrents: Array.isArray(data) ? data : [] });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
