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
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (user.torrserver_login && user.torrserver_password) {
      const authHeader = Buffer.from(`${user.torrserver_login}:${user.torrserver_password}`).toString('base64');
      headers['Authorization'] = `Basic ${authHeader}`;
    }

    const res = await fetch(`${torrserverUrl}/torrents`, { 
      method: 'POST', 
      headers,
      body: JSON.stringify({ action: 'list' }),
    });

    console.log('Torrserver ping status:', res.status);
    console.log('Torrserver ping headers sent:', headers);
    
    if (res.status === 200) {
      console.log('Torrserver OK');
      return NextResponse.json({ ok: true, message: 'Подключение работает' });
    } else if (res.status === 401 || res.status === 403) {
      console.log('Torrserver auth failed');
      return NextResponse.json({ ok: false, error: 'Неверные логин/пароль' }, { status: 400 });
    } else {
      const errorText = await res.text();
      console.log('Torrserver error:', res.status, errorText);
      return NextResponse.json({ ok: false, error: `Ошибка: ${res.status} - ${errorText}` }, { status: 500 });
    }
  } catch (err) {
    return NextResponse.json({ ok: false, error: `Не удалось подключиться: ${(err as Error).message}` }, { status: 500 });
  }
}
