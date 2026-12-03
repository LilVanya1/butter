import type { ReactNode } from 'react';

export function Box({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div
      className="fixed inset-0 bg-[#05080d]/80 backdrop-blur-[2px] z-40 flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="card w-full max-w-[720px] max-h-[90vh] overflow-y-auto mb-0 border-accent/50 shadow-[0_18px_44px_rgba(0,0,0,0.6)] px-5 py-4" role="dialog">{children}</div>
    </div>
  );
}
