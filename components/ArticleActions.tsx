'use client';
import { useState, useSyncExternalStore } from 'react';
import { Share2, Link as LinkIcon, Printer, MessageCircle, Linkedin, Facebook } from 'lucide-react';

const emptySubscribe = () => () => {};

export default function ArticleActions({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);
  const currentUrl = useSyncExternalStore(
    emptySubscribe,
    () => window.location.href,
    () => ''
  );

  async function copyLink() {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback if clipboard API is restricted.
    }
  }

  async function share() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {
        // User dismissed share dialog or share unavailable.
      }
    } else {
      await copyLink();
    }
  }

  const encodedUrl = encodeURIComponent(currentUrl);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${title} `)}${encodedUrl}`;
  const linkedinHref = `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`;
  const facebookHref = `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`;

  return (
    <div className="article-actions">
      <a
        className="btn btn-secondary"
        href={whatsappHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on WhatsApp"
      >
        <MessageCircle /> WhatsApp
      </a>
      <a
        className="btn btn-secondary"
        href={linkedinHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on LinkedIn"
      >
        <Linkedin /> LinkedIn
      </a>
      <a
        className="btn btn-secondary"
        href={facebookHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on Facebook"
      >
        <Facebook /> Facebook
      </a>
      <button type="button" className="btn btn-secondary" onClick={share}>
        <Share2 /> Share
      </button>
      <button type="button" className="btn btn-secondary" onClick={copyLink}>
        <LinkIcon /> {copied ? 'Copied' : 'Copy link'}
      </button>
      <button type="button" className="btn btn-ghost" onClick={() => window.print()}>
        <Printer /> Print
      </button>
    </div>
  );
}

