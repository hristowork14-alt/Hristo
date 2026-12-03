'use client';
// A QR code of the salon's link, for the counter or the mirror (made in the browser).
import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

export default function QrCode({ text, name }: { text: string; name: string }) {
  const svg = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [text, name]);
  const download = () => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `qr-${name}.svg` });
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'flex-end', flexWrap: 'wrap' }}>
      <div className="qr" role="img" aria-label={`QR код: ${name}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <button className="btn secondary small" onClick={download}>Изтегли QR кода</button>
    </div>
  );
}
