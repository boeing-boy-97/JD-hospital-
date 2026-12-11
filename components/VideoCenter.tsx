'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import type { Video } from '@/lib/repositories';
import { PlayCircle, Search } from 'lucide-react';

const embedId = (url: string) => {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1);
    if (u.pathname.includes('/embed/')) return u.pathname.split('/embed/')[1];
    return u.searchParams.get('v') || '';
  } catch {
    return '';
  }
};

export default function VideoCenter({ videos }: { videos: Video[] }) {
  const params = useSearchParams();
  const initialVideoSlug = params.get('video') || '';
  const matched = initialVideoSlug ? videos.find((v) => v.slug === initialVideoSlug) : undefined;
  const [q, setQ] = useState(matched ? matched.title : '');
  const [category, setCategory] = useState('');
  const [active, setActive] = useState<Video | null>(null);
  const list = videos.filter(
    (v) =>
      (v.title + v.category + v.slug).toLowerCase().includes(q.toLowerCase()) &&
      (!category || v.category === category)
  );
  return (
    <>
      <div className="directory-toolbar">
        <div className="field search-wide">
          <label>Search videos</label>
          <div className="input-icon">
            <Search />
            <input
              aria-label="Search videos"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Topic or specialty"
            />
          </div>
        </div>
        <div className="field">
          <label>Category</label>
          <select aria-label="Filter videos by category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {[...new Set(videos.map((v) => v.category))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
      </div>
      {list.length ? (
        <div className="video-grid">
          {list.map((v) => {
            const id = embedId(v.youtube_url);
            return (
              <article className="video-card" key={v.id}>
                {active?.id === v.id && id ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`}
                    title={v.title}
                    allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    loading="lazy"
                  />
                ) : (
                  <button
                    disabled={!id}
                    onClick={() => id && setActive(v)}
                    aria-label={id ? `Play ${v.title}` : `${v.title} — Educational briefing`}
                  >
                    <PlayCircle />
                    <span>{id ? 'Play video' : 'Clinical briefing'}</span>
                  </button>
                )}
                <small>{v.category}</small>
                <h3>{v.title}</h3>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty">
          <h3>No videos found</h3>
          <p>Try another topic or category.</p>
          <button
            className="btn btn-primary"
            onClick={() => {
              setQ('');
              setCategory('');
            }}
          >
            Reset filters
          </button>
        </div>
      )}
      <div className="notice" style={{ marginTop: 30 }}>
        Videos provide general education and do not replace personal medical advice.
      </div>
    </>
  );
}

