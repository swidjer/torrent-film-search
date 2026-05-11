'use client';

import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useState, useEffect, Suspense, useRef, useCallback } from 'react';
import Image from 'next/image';
import Header from '@/components/Header';

interface UserProfile {
  id: string;
  username: string;
  email: string;
  avatar: string | null;
  bio: string | null;
  created_at: string;
}

function ProfileContent() {
  const { data: session, status, update: updateSession } = useSession();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editAvatar, setEditAvatar] = useState<string | null>(null);
  const [editBio, setEditBio] = useState('');
  const [avatarInput, setAvatarInput] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  const fetchProfile = useCallback(async () => {
    if (!session?.user?.id) return;
    try {
      const res = await fetch('/api/profile');
      const data = await res.json();
      setProfile(data);
      setEditAvatar(data.avatar);
      setEditBio(data.bio || '');
    } catch {
      console.error('Failed to fetch profile');
    }
  }, [session?.user?.id]);

  useEffect(() => {
    if (status === 'authenticated' && session?.user?.id) {
      fetchProfile();
    }
  }, [status, session?.user?.id, fetchProfile]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          avatar: editAvatar,
          bio: editBio,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        console.error('Save failed:', res.status, errorData);
        alert(`Ошибка сохранения: ${errorData.error || res.status}`);
        return;
      }

      setProfile((prev) => prev ? {
        ...prev,
        avatar: editAvatar,
        bio: editBio,
      } : null);
      setIsEditing(false);
      setAvatarInput('');
      await updateSession();
    } catch (err) {
      console.error('Failed to save profile:', err);
      alert('Ошибка сети при сохранении');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setIsEditing(false);
    setEditAvatar(profile?.avatar || null);
    setEditBio(profile?.bio || '');
    // Torrserver fields removed
    setAvatarInput('');
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert('Файл слишком большой (макс. 2MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result as string;
      setEditAvatar(result);
    };
    reader.readAsDataURL(file);
  };

  const displayAvatar = editAvatar || profile?.avatar;
  const displayName = profile?.username || session?.user?.name || '';

  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center py-20">
        <svg className="animate-spin h-12 w-12" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      </div>
    );
  }

  if (!session?.user) return null;

  return (
    <>
      <div className="card p-8 mb-8">
        <div className="flex items-start gap-6">
          <div className="relative flex-shrink-0">
            {displayAvatar ? (
              <div className="w-24 h-24 rounded-full overflow-hidden" style={{ border: '2px solid var(--accent)' }}>
                <Image
                  src={displayAvatar}
                  alt={displayName}
                  width={96}
                  height={96}
                  className="w-full h-full object-cover"
                  unoptimized
                />
              </div>
            ) : (
              <div className="w-24 h-24 rounded-full flex items-center justify-center font-bold text-3xl" style={{ background: 'var(--accent)', color: 'var(--bg-primary)' }}>
                {displayName.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-bold" style={{ fontFamily: 'var(--font-playfair, serif)', color: 'var(--text-primary)' }}>{displayName}</h2>
              {!isEditing && (
                <button
                  onClick={() => setIsEditing(true)}
                  className="text-sm px-3 py-1 rounded transition-colors"
                  style={{ color: 'var(--accent)', border: '1px solid var(--accent)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--accent-soft)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                >
                  Редактировать
                </button>
              )}
            </div>
            <p style={{ color: 'var(--text-secondary)' }}>{profile?.email}</p>
            {profile?.bio && (
              <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>{profile.bio}</p>
            )}
            <p className="text-sm mt-2" style={{ color: 'var(--text-muted)' }}>
              На сайте с {new Date(profile?.created_at || '').toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' })}
            </p>
          </div>
        </div>

        {isEditing && (
          <div className="mt-6 pt-6" style={{ borderTop: '1px solid var(--border)' }}>
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>Аватар</label>
                <div className="flex items-center gap-4">
                  <div className="relative">
                    {editAvatar ? (
                      <div className="w-16 h-16 rounded-full overflow-hidden" style={{ border: '2px solid var(--accent)' }}>
                        <Image src={editAvatar} alt="Preview" width={64} height={64} className="w-full h-full object-cover" unoptimized />
                      </div>
                    ) : (
                      <div className="w-16 h-16 rounded-full flex items-center justify-center font-bold text-xl" style={{ background: 'var(--bg-tertiary)', color: 'var(--accent)', border: '1px solid var(--border)' }}>
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="flex-1">
                    <input
                      type="file"
                      ref={fileInputRef}
                      accept="image/*,.gif"
                      onChange={handleAvatarFile}
                      className="hidden"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="btn-secondary text-sm py-1.5 px-3"
                      >
                        Загрузить файл
                      </button>
                      {editAvatar && (
                        <button
                          type="button"
                          onClick={() => { setEditAvatar(null); setAvatarInput(''); }}
                          className="text-sm py-1.5 px-3 rounded transition-colors"
                          style={{ color: 'var(--danger)', border: '1px solid var(--danger)' }}
                          onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(160, 96, 80, 0.1)'; }}
                          onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                        >
                          Удалить
                        </button>
                      )}
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Или вставьте URL:</p>
                    <input
                      type="text"
                      value={avatarInput}
                      onChange={(e) => { setAvatarInput(e.target.value); setEditAvatar(e.target.value || null); }}
                      placeholder="https://example.com/avatar.jpg или .gif"
                      className="input-search text-sm mt-1 py-2"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: 'var(--text-secondary)' }}>О себе</label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="Расскажите о себе..."
                  rows={3}
                  maxLength={500}
                  className="input-search resize-none"
                />
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{editBio.length}/500</p>
              </div>

              {/* Torrserver settings removed */}

              <div className="flex gap-3">
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="btn-primary disabled:opacity-50"
                >
                  {isSaving ? 'Сохранение...' : 'Сохранить'}
                </button>
                <button
                  onClick={handleCancel}
                  className="btn-secondary"
                >
                  Отмена
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      </>
  );
}

export default function ProfilePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="max-w-4xl mx-auto px-4 py-8 flex-1">
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-20">
              <svg className="animate-spin h-12 w-12" style={{ color: 'var(--accent)' }} viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          }
        >
          <ProfileContent />
        </Suspense>
      </main>
    </div>
  );
}
