'use client';
// Big "book now" button that opens the chat widget (loaded with data-launcher="none").
declare global {
  interface Window { SalonAgent?: { open: () => void } }
}

export default function OpenChatButton({ label }: { label: string }) {
  return (
    <button type="button" className="btn big-cta" onClick={() => window.SalonAgent?.open()}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
      </svg>
      {label}
    </button>
  );
}
