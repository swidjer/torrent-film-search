'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';
import Header from '@/components/Header';
import Link from 'next/link';

import Image from 'next/image';

interface User {
  id: string;
  username: string;
  email: string;
  avatar: string | null;
  bio: string | null;
  created_at: string;
}

interface Friend extends User {
  friendship_created_at: string;
}

interface PendingRequest extends User {
  request_created_at: string;
}

export default function FriendsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'friends' | 'requests' | 'search'>('friends');
  const [friends, setFriends] = useState<Friend[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PendingRequest[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  const fetchFriends = useCallback(async () => {
    if (!session?.user?.id) return;
    setIsLoading(true);
    try {
      const res = await fetch('/api/friends');
      const data = await res.json();
      setFriends(data.friends || []);
    } catch {
      console.error('Failed to fetch friends');
    } finally {
      setIsLoading(false);
    }
  }, [session?.user?.id]);

  const fetchPendingRequests = useCallback(async () => {
    if (!session?.user?.id) return;
    try {
      const res = await fetch('/api/friends?action=pending');
      const data = await res.json();
      setPendingRequests(data.requests || []);
    } catch {
      console.error('Failed to fetch pending requests');
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (status === 'authenticated' && session?.user?.id) {
      fetchFriends();
      fetchPendingRequests();
    }
  }, [status, session?.user?.id, fetchFriends, fetchPendingRequests]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const res = await fetch(`/api/friends?action=search&q=${encodeURIComponent(searchQuery.trim())}`);
      const data = await res.json();
      const filtered = (data.users || []).filter(
        (u: User) => u.id !== session?.user?.id
      );
      setSearchResults(filtered);
    } catch {
      console.error('Failed to search users');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendRequest = async (friendId: string) => {
    setActionLoading(friendId);
    try {
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', friendId }),
      });
      if (res.ok) {
        setSearchResults((prev) => prev.filter((u) => u.id !== friendId));
      }
    } catch {
      console.error('Failed to send friend request');
    } finally {
      setActionLoading(null);
    }
  };

  const handleAcceptRequest = async (friendId: string) => {
    setActionLoading(friendId);
    try {
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'accept', friendId }),
      });
      if (res.ok) {
        fetchPendingRequests();
        fetchFriends();
      }
    } catch {
      console.error('Failed to accept request');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectRequest = async (friendId: string) => {
    setActionLoading(friendId);
    try {
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', friendId }),
      });
      if (res.ok) {
        setPendingRequests((prev) => prev.filter((u) => u.id !== friendId));
      }
    } catch {
      console.error('Failed to reject request');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    setActionLoading(friendId);
    try {
      const res = await fetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'remove', friendId }),
      });
      if (res.ok) {
        setFriends((prev) => prev.filter((f) => f.id !== friendId));
      }
    } catch {
      console.error('Failed to remove friend');
    } finally {
      setActionLoading(null);
    }
  };

  if (status === 'loading' || status === 'unauthenticated') {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex items-center justify-center flex-1">
          <svg className="animate-spin h-12 w-12" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-8 flex-1">
        <h1 className="text-3xl font-bold mb-8" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>
          Друзья
        </h1>

        <div className="flex gap-1 mb-8 p-1 w-fit rounded" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border)' }}>
          <button
            onClick={() => setActiveTab('friends')}
            className="px-4 py-2 rounded text-sm font-medium transition-all duration-200"
            style={activeTab === 'friends'
              ? { background: 'var(--accent)', color: 'var(--bg-primary)' }
              : { color: 'var(--text-muted)', background: 'transparent' }
            }
            onMouseEnter={(e) => { if (activeTab !== 'friends') { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-tertiary)'; } }}
            onMouseLeave={(e) => { if (activeTab !== 'friends') { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'transparent'; } }}
          >
            Друзья ({friends.length})
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className="px-4 py-2 rounded text-sm font-medium transition-all duration-200 relative"
            style={activeTab === 'requests'
              ? { background: 'var(--accent)', color: 'var(--bg-primary)' }
              : { color: 'var(--text-muted)', background: 'transparent' }
            }
            onMouseEnter={(e) => { if (activeTab !== 'requests') { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-tertiary)'; } }}
            onMouseLeave={(e) => { if (activeTab !== 'requests') { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'transparent'; } }}
          >
            Заявки
            {pendingRequests.length > 0 && (
              <span className="ml-1.5 inline-flex items-center justify-center w-5 h-5 text-xs font-bold rounded-full" style={{ background: 'var(--accent)', color: 'var(--bg-primary)' }}>
                {pendingRequests.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('search')}
            className="px-4 py-2 rounded text-sm font-medium transition-all duration-200"
            style={activeTab === 'search'
              ? { background: 'var(--accent)', color: 'var(--bg-primary)' }
              : { color: 'var(--text-muted)', background: 'transparent' }
            }
            onMouseEnter={(e) => { if (activeTab !== 'search') { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--bg-tertiary)'; } }}
            onMouseLeave={(e) => { if (activeTab !== 'search') { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'transparent'; } }}
          >
            Поиск
          </button>
        </div>

        {activeTab === 'friends' && (
          <div>
            {isLoading && (
              <div className="flex items-center justify-center py-20">
                <svg className="animate-spin h-8 w-8" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              </div>
            )}

            {!isLoading && friends.length === 0 && (
              <div className="card p-8 text-center">
                <svg className="w-16 h-16 mx-auto mb-4" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <p className="text-lg mb-2" style={{ color: 'var(--text-secondary)' }}>У вас пока нет друзей</p>
                <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>Найдите пользователей и добавьте их в друзья</p>
                <button
                  onClick={() => setActiveTab('search')}
                  className="btn-primary inline-flex items-center gap-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  Найти друзей
                </button>
              </div>
            )}

            {!isLoading && friends.length > 0 && (
              <div className="space-y-3">
                {friends.map((friend) => (
                  <div key={friend.id} className="card flex items-center gap-4 p-4">
                    <div className="relative flex-shrink-0">
                      {friend.avatar ? (
                        <div className="w-12 h-12 rounded-full overflow-hidden" style={{ border: '1px solid var(--accent)' }}>
                          <Image src={friend.avatar} alt={friend.username} width={48} height={48} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg" style={{ background: 'var(--accent)', color: 'var(--bg-primary)' }}>
                      {friend.username.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold truncate" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>{friend.username}</h3>
                      {friend.bio && (
                        <p className="text-sm truncate" style={{ color: 'var(--text-secondary)' }}>{friend.bio}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleRemoveFriend(friend.id)}
                      disabled={actionLoading === friend.id}
                      className="text-sm px-3 py-1.5 rounded transition-colors disabled:opacity-50"
                      style={{ color: 'var(--danger)', border: '1px solid var(--danger)' }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(160, 96, 80, 0.1)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                    >
                      {actionLoading === friend.id ? '...' : 'Удалить'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'requests' && (
          <div>
            {pendingRequests.length === 0 && (
              <div className="card p-8 text-center">
                <svg className="w-16 h-16 mx-auto mb-4" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <p className="text-lg" style={{ color: 'var(--text-secondary)' }}>Нет входящих заявок</p>
              </div>
            )}

            {pendingRequests.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold mb-4" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>
                  Входящие заявки ({pendingRequests.length})
                </h2>
                {pendingRequests.map((request) => (
                  <div key={request.id} className="card flex items-center gap-4 p-4">
                    <div className="relative flex-shrink-0">
                      {request.avatar ? (
                        <div className="w-12 h-12 rounded-full overflow-hidden" style={{ border: '1px solid var(--accent)' }}>
                          <Image src={request.avatar} alt={request.username} width={48} height={48} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg" style={{ background: 'var(--accent)', color: 'var(--bg-primary)' }}>
                      {request.username.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold truncate" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>{request.username}</h3>
                      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {new Date(request.request_created_at).toLocaleDateString('ru-RU', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleAcceptRequest(request.id)}
                        disabled={actionLoading === request.id}
                        className="btn-primary text-sm py-1.5 px-4 disabled:opacity-50"
                      >
                        {actionLoading === request.id ? '...' : 'Принять'}
                      </button>
                      <button
                        onClick={() => handleRejectRequest(request.id)}
                        disabled={actionLoading === request.id}
                        className="text-sm px-3 py-1.5 rounded transition-colors disabled:opacity-50"
                        style={{ color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
                        onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--bg-tertiary)'; }}
                        onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                      >
                        {actionLoading === request.id ? '...' : 'Отклонить'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'search' && (
          <div>
            <form onSubmit={handleSearch} className="mb-6">
              <div className="flex gap-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Поиск пользователя по имени..."
                  className="input-search flex-1"
                />
                <button
                  type="submit"
                  disabled={isSearching || !searchQuery.trim()}
                  className="btn-primary min-w-[120px] disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSearching ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                    </span>
                  ) : (
                    'Найти'
                  )}
                </button>
              </div>
            </form>

            {searchResults.length === 0 && searchQuery && !isSearching && (
              <div className="card p-8 text-center">
                <p className="text-lg" style={{ color: 'var(--text-secondary)' }}>Пользователи не найдены</p>
                <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>Попробуйте другой запрос</p>
              </div>
            )}

            {searchResults.length > 0 && (
              <div className="space-y-3">
                {searchResults.map((user) => (
                  <div key={user.id} className="card flex items-center gap-4 p-4">
                    <div className="relative flex-shrink-0">
                      {user.avatar ? (
                        <div className="w-12 h-12 rounded-full overflow-hidden" style={{ border: '1px solid var(--accent)' }}>
                          <Image src={user.avatar} alt={user.username} width={48} height={48} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg" style={{ background: 'var(--bg-tertiary)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold truncate" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>{user.username}</h3>
                      {user.bio && (
                        <p className="text-sm truncate" style={{ color: 'var(--text-secondary)' }}>{user.bio}</p>
                      )}
                    </div>
                    <button
                      onClick={() => handleSendRequest(user.id)}
                      disabled={actionLoading === user.id}
                      className="btn-primary text-sm py-1.5 px-4 disabled:opacity-50"
                    >
                      {actionLoading === user.id ? '...' : 'Добавить'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
