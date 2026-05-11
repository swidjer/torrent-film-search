import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { getUserById } from '@/lib/db';

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const user = await getUserById(session.user.id);
  if (!user?.torrserver_url) {
    return NextResponse.json({ error: 'Torrserver not configured' }, { status: 400 });
  }

  const body = await request.json();
  const { magnet, link, title } = body;
  
  let torrentData: string | null = null;
  
  if (magnet) {
    torrentData = magnet;
  } else if (link) {
    try {
      const torrentRes = await fetch(link, {
        headers: {
          'Accept': 'application/x-bittorrent, application/octet-stream, */*',
        },
      });
      if (!torrentRes.ok) {
        return NextResponse.json({ error: `Не удалось скачать .torrent файл (${torrentRes.status})` }, { status: 400 });
      }
      const contentType = torrentRes.headers.get('content-type') || '';
      if (contentType.includes('html')) {
        return NextResponse.json({ error: 'Ссылка ведёт на HTML-страницу, а не на .torrent файл' }, { status: 400 });
      }
      const torrentBuffer = await torrentRes.arrayBuffer();
      torrentData = Buffer.from(torrentBuffer).toString('base64');
    } catch (err) {
      console.error('Download error:', err);
      return NextResponse.json({ error: 'Ошибка при скачивании торрент-файла' }, { status: 500 });
    }
  }
  
  if (!torrentData) {
    return NextResponse.json({ error: 'Magnet link or download URL required' }, { status: 400 });
  }

  try {
    const torrserverUrl = user.torrserver_url.replace(/\/$/, '');
    const headers: HeadersInit = { 'Content-Type': 'application/json' };
    if (user.torrserver_login && user.torrserver_password) {
      const authHeader = Buffer.from(`${user.torrserver_login}:${user.torrserver_password}`).toString('base64');
      headers['Authorization'] = `Basic ${authHeader}`;
    }
    const requestBody = magnet 
      ? { action: 'add', link: torrentData, title: title || 'Torrent', save: true }
      : { action: 'add', file: torrentData, title: title || 'Torrent', save: true };
    
    const response = await fetch(`${torrserverUrl}/torrents`, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.error('Torrserver error:', response.status, errorText, 'Request:', requestBody);
      return NextResponse.json({ error: `Torrserver (${response.status}): ${errorText || 'пустой ответ'}` }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Torrserver request failed:', error);
    return NextResponse.json({ error: 'Failed to connect to Torrserver' }, { status: 500 });
  }
}
