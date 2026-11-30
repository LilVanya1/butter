import type { ReactNode } from 'react';

export function Box({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  return (
    <div
      className="fixed inset-0 bg-black/70 z-40 flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="card w-full max-w-[720px] max-h-[90vh] overflow-y-auto mb-0">{children}</div>
    </div>
  );
}
