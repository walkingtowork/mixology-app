import { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import type { Menu } from '../../types/cocktails';
import Button from '../ui/Button';
import { shareUrl } from './planner';

/** Opens a page with just the menu's name and code, and prints it. False if a pop-up blocker stopped it. */
function printCode(name: string, image: string): boolean {
  const win = window.open('', '_blank');
  if (!win) return false;
  const { document: doc } = win;
  doc.write(`<!DOCTYPE html><html><head><title>QR code</title>
    <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@600&display=swap" rel="stylesheet">
    <style>body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;
    gap:20px;font-family:Fredoka,sans-serif;text-align:center}h1{margin:0;font-size:2.2rem;font-weight:600}p{margin:0}</style>
    </head><body><h1></h1><img width="280" height="280" alt=""><p>Scan to see the menu</p></body></html>`);
  doc.close();
  // Set as text, never written as markup: the name is whatever was typed.
  doc.title = `${name}: QR code`;
  doc.querySelector('h1')!.textContent = name;
  const img = doc.querySelector('img')!;
  img.onload = () => { void doc.fonts.ready.then(() => win.print()); };
  img.src = image;
  return true;
}

/** How guests get to the menu: its link and QR code, and whether they can order yet. */
export default function SharePanel({ menu }: { menu: Menu }) {
  const url = shareUrl(menu);
  const code = useRef<HTMLDivElement>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 4000);
    return () => clearTimeout(timer);
  }, [note]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setNote('Link copied.');
    } catch {
      setNote("The link didn't copy. Select it above instead.");
    }
  };

  const print = () => {
    const canvas = code.current?.querySelector('canvas');
    if (canvas && !printCode(menu.name, canvas.toDataURL('image/png'))) {
      setNote('Your browser blocked the print page. Allow pop-ups for this site and try again.');
    }
  };

  return (
    <div className="planner-share">
      <p className="planner-share-state">
        {menu.is_active
          ? 'This menu is live. Guests with the link or code can order from it.'
          : "Guests with the link can look at this menu, but they can't order until you go live."}
      </p>
      <div className="planner-qr" ref={code}>
        <QRCodeCanvas value={url} size={440} marginSize={2} title={`QR code for ${menu.name}`} />
        <span className="muted">Scan to see the menu</span>
      </div>
      <label className="field">
        <span className="form-label">Link for guests</span>
        <input className="form-input" readOnly value={url} onFocus={e => e.target.select()} />
      </label>
      <div className="planner-share-actions">
        <Button variant="primary" onClick={copy}>Copy link</Button>
        <Button onClick={print}>Print code</Button>
      </div>
      <p role="status" className="planner-share-note">{note}</p>
    </div>
  );
}
