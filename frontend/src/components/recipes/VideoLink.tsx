import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { readVideoLink } from '../../services/cocktailsApi';
import Button from '../ui/Button';
import { isVideoLink, type Video } from './videoReader';

interface Props {
  link: string;
  onLink: (link: string) => void;
  /** Read the link at once, instead of waiting for the button. */
  readNow: boolean;
  /** The video, and its description to look for recipes in (blank to paste one instead). */
  onRead: (video: Video, description: string) => void;
}

/** The "Paste a link" tab of /recipes/import: a YouTube link, whose description holds the recipe. */
export default function VideoLink({ link, onLink, readNow, onRead }: Props) {
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Leaving the tab drops an answer still on its way, so it can't replace what's done since. */
  const showing = useRef(true);

  const read = async () => {
    if (reading) return;
    if (!isVideoLink(link)) {
      setError(link.trim() ? 'That isn’t a link to a YouTube video. For anything else, copy the recipe and use “Paste text”.' : 'Paste a link first.');
      return;
    }
    setReading(true);
    setError(null);
    try {
      const { url, title, description } = await readVideoLink(link.trim());
      if (showing.current) onRead({ url, title }, description);
    } catch (err) {
      if (!showing.current) return;
      setError(err instanceof Error ? err.message : 'Couldn’t read that link.');
      setReading(false);
    }
  };

  const start = useRef(readNow ? read : null);
  useEffect(() => {
    showing.current = true;
    void start.current?.();
    start.current = null;   // once, even when React runs effects twice in development
    return () => { showing.current = false; };
  }, []);

  const address = /^https?:/i.test(link.trim()) ? link.trim() : `https://${link.trim()}`;
  return (
    <form className="card import-link" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); void read(); }}>
      <label className="form-label" htmlFor="import-link">Link to a YouTube video</label>
      <div className="import-link-row">
        <input
          id="import-link"
          className="form-input"
          type="url"
          inputMode="url"
          value={link}
          onChange={e => { onLink(e.target.value); setError(null); }}
          placeholder="https://www.youtube.com/watch?v=…"
          autoComplete="off"
          readOnly={reading}
          autoFocus
          aria-describedby="import-link-about"
        />
        <Button type="submit" variant="primary" disabled={reading}>{reading ? 'Reading…' : 'Find recipes'}</Button>
      </div>
      {error && (
        <div className="import-link-error">
          <p role="alert" className="form-error">{error}</p>
          {isVideoLink(link) && (
            <Button type="button" size="sm" onClick={() => onRead({ url: address, title: '' }, '')}>Paste the recipe instead</Button>
          )}
        </div>
      )}
      <p id="import-link-about" className="muted">
        This reads the recipes written in the video’s description. Nothing is saved until you say so.
      </p>
      {/* YouTube's API terms ask for these two links. */}
      <p className="muted import-link-terms">
        Uses YouTube: <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">Terms of Service</a>,{' '}
        <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google Privacy Policy</a>
      </p>
    </form>
  );
}
