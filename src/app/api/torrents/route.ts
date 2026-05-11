import { NextRequest, NextResponse } from 'next/server';
import { searchJackett, getTrackerLinks, type TorrentResult, type TrackerLink } from '@/lib/torrents';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get('q');

  if (!query) {
    return NextResponse.json({ error: 'Query parameter "q" is required' }, { status: 400 });
  }

  const jackettApiKey = process.env.JACKETT_API_KEY || '';

  let torrents: TorrentResult[] = [];
  let trackerLinks: TrackerLink[] = [];

  if (jackettApiKey) {
    torrents = await searchJackett(query);
  } else {
    trackerLinks = getTrackerLinks(query);
  }

  return NextResponse.json({ torrents, trackerLinks });
}
