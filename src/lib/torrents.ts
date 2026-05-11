import axios from 'axios';

export interface TorrentResult {
  title: string;
  size: string;
  sizeBytes: number;
  seeders: number;
  leechers: number;
  publishDate: string;
  publishDateRaw: string;
  downloadUrl: string;
  magnetUrl: string;
  source: string;
  category: string;
}

export interface TrackerLink {
  name: string;
  url: string;
  color: string;
  icon: string;
  description: string;
}

export function getTrackerLinks(query: string): TrackerLink[] {
  const q = encodeURIComponent(query);
  return [
    {
      name: 'Rutracker',
      url: `https://rutracker.org/forum/tracker.php?nm=${q}`,
      color: 'from-blue-600 to-blue-800',
      icon: 'R',
      description: 'Крупнейший русскоязычный трекер',
    },
    {
      name: 'Rutor',
      url: `http://rutor.info/search/0/1/000/0/${q}`,
      color: 'from-green-600 to-green-800',
      icon: 'R',
      description: 'Популярный торрент-трекер',
    },
    {
      name: 'Kinozal',
      url: `http://kinozal.tv/browse.php?s=${q}&c=1001&o=5`,
      color: 'from-purple-600 to-purple-800',
      icon: 'K',
      description: 'Кино и сериалы',
    },
    {
      name: 'Bitru',
      url: `https://bitru.org/search/?q=${q}`,
      color: 'from-yellow-600 to-yellow-800',
      icon: 'B',
      description: 'Русскоязычный трекер',
    },
    {
      name: 'NNMClub',
      url: `https://nnmclub.to/forum/tracker.php?nm=${q}`,
      color: 'from-red-600 to-red-800',
      icon: 'N',
      description: 'New Nexus Media Club',
    },
  ];
}

function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffHours < 1) return 'Только что';
    if (diffHours < 24) return `${diffHours} ч. назад`;
    if (diffDays < 7) return `${diffDays} дн. назад`;
    return date.toLocaleDateString('ru-RU');
  } catch {
    return dateStr;
  }
}

export async function searchJackett(query: string): Promise<TorrentResult[]> {
  const jackettUrl = (process.env.JACKETT_URL || 'http://127.0.0.1:9117').replace(/\/$/, '');
  const jackettApiKey = process.env.JACKETT_API_KEY || '';

  if (!jackettApiKey) {
    return [];
  }

  try {
    const response = await axios.get(`${jackettUrl}/api/v2.0/indexers/all/results`, {
      params: {
        apikey: jackettApiKey,
        Query: query,
        Category: '2000,2010,2020,2030,2040,2045,2050,2060,2070,2080',
      },
      timeout: 30000,
    });

    const data = response.data;
    if (!data || !data.Results || !Array.isArray(data.Results)) {
      return [];
    }

    const results: TorrentResult[] = [];

    for (const item of data.Results) {
      const title = item.Title || '';
      if (!title) continue;

      const sizeBytes = item.Size || 0;
      const seeders = item.Seeders || 0;
      const leechers = item.Leechers || 0;
      const publishDateRaw = item.PublishDate || '';
      const publishDate = publishDateRaw ? formatDate(publishDateRaw) : '';

      const magnetUrl = item.MagnetUri || '';
      const downloadUrl = item.Link || item.Comments || '';
      const trackerName = item.Tracker || item.TrackerName || 'Unknown';

      results.push({
        title,
        size: sizeBytes > 0 ? formatSize(sizeBytes) : 'N/A',
        sizeBytes,
        seeders,
        leechers,
        publishDate,
        publishDateRaw,
        downloadUrl,
        magnetUrl,
        source: trackerName,
        category: item.CategoryDesc || 'Movie',
      });
    }

    return results;
  } catch (error) {
    console.error('Jackett search error:', error);
    return [];
  }
}
