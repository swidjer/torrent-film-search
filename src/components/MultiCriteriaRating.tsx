'use client';

import { useState, useCallback } from 'react';

interface MultiCriteriaRatingProps {
  ratingScript: number | null;
  ratingVisual: number | null;
  ratingSound: number | null;
  onRate: (ratingScript: number | null, ratingVisual: number | null, ratingSound: number | null) => void;
  size?: 'sm' | 'md' | 'lg';
}

export default function MultiCriteriaRating({ 
  ratingScript, 
  ratingVisual, 
  ratingSound, 
  onRate,
  size = 'md' 
}: MultiCriteriaRatingProps) {
  const [hoverScript, setHoverScript] = useState(0);
  const [hoverVisual, setHoverVisual] = useState(0);
  const [hoverSound, setHoverSound] = useState(0);

  const sizeClass = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  }[size];

  const handleClick = useCallback((criteria: 'script' | 'visual' | 'sound', value: number) => {
    const currentRating = criteria === 'script' ? ratingScript : criteria === 'visual' ? ratingVisual : ratingSound;

    if (value === currentRating) {
      if (criteria === 'script') onRate(null, ratingVisual, ratingSound);
      else if (criteria === 'visual') onRate(ratingScript, null, ratingSound);
      else onRate(ratingScript, ratingVisual, null);
    } else {
      if (criteria === 'script') onRate(value, ratingVisual || null, ratingSound || null);
      else if (criteria === 'visual') onRate(ratingScript || null, value, ratingSound || null);
      else onRate(ratingScript || null, ratingVisual || null, value);
    }
  }, [ratingScript, ratingVisual, ratingSound, onRate]);

  const criteria = [
    { key: 'script', label: 'Сценарий', rating: ratingScript, hover: hoverScript, setHover: setHoverScript },
    { key: 'visual', label: 'Визуал', rating: ratingVisual, hover: hoverVisual, setHover: setHoverVisual },
    { key: 'sound', label: 'Звук', rating: ratingSound, hover: hoverSound, setHover: setHoverSound },
  ];

  return (
    <div className="space-y-2">
      {criteria.map(({ key, label, rating, hover, setHover }) => (
        <div key={key} className="flex items-center gap-2">
          <span className="text-base px-3 py-1.5 rounded border w-24 text-center flex items-center justify-center" style={{ borderColor: 'var(--border)', color: 'var(--text-secondary)' }}>{label}</span>
          <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((star) => (
              <button
                key={star}
                type="button"
                className={`${sizeClass} cursor-pointer transition-all duration-200 hover:scale-110`}
                style={{
                  color: star <= (hover || rating || 0) ? 'var(--accent)' : 'var(--border)',
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  console.log('Star clicked:', key, star);
                  handleClick(key as 'script' | 'visual' | 'sound', star);
                }}
                onMouseEnter={() => setHover(star)}
                onMouseLeave={() => setHover(0)}
                aria-label={`${label}: ${star} из 10`}
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              </button>
            ))}
          </div>
          {rating !== null && <span className="text-xs text-gray-400 ml-1">{rating}</span>}
        </div>
      ))}
    </div>
  );
}