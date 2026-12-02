// "Scan to join": a big, high-contrast QR code of the invite link, so friends
// sitting at the same table can join without typing a code.
import { useMemo } from 'react';
import { renderSVG } from 'uqr';
import { Sheet } from './Overlays';

export function QrSheet({ open, onClose, link, code }: { open: boolean; onClose: () => void; link: string; code: string }) {
  // Quiet zone (border) included; black on white scans reliably even in dim rooms.
  const svg = useMemo(() => renderSVG(link, { ecc: 'M', border: 2, pixelSize: 10, whiteColor: '#ffffff', blackColor: '#0b0b1a' }), [link]);
  return (
    <Sheet open={open} onClose={onClose} title="Scan to join">
      <div className="flex flex-col items-center gap-4 pb-2">
        <div
          className="w-[min(72vw,300px)] overflow-hidden rounded-2xl bg-white p-2 shadow-[0_0_40px_rgb(233_216_166/0.35)] [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          role="img"
          aria-label={`QR code to join room ${code.split('').join(' ')}`}
          // uqr builds the SVG from the link itself (no user HTML involved).
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="font-display text-3xl font-extrabold tracking-[0.4em] text-villager">{code}</p>
        <p className="max-w-xs text-center text-sm text-ink/60">Point a phone camera at the code to open the game straight into this room.</p>
      </div>
    </Sheet>
  );
}
