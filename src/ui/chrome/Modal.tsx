import { useEffect,useRef,type ReactNode } from 'react';

export function Box({ children, onClose }: { children: ReactNode; onClose?: () => void }) {
  const box=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const previous=document.activeElement;
    box.current?.focus();
    return ()=>{if(previous instanceof HTMLElement) previous.focus();};
  },[]);
  return (
    <div
      className="fixed inset-0 bg-[#05080d]/80 backdrop-blur-[2px] z-40 flex items-center justify-center p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="card w-full max-w-[720px] max-h-[90vh] overflow-y-auto mb-0 border-accent/50 shadow-[0_18px_44px_rgba(0,0,0,0.6)] px-5 py-4" role="dialog" aria-modal="true" tabIndex={-1} ref={box} onKeyDown={e=>{
        if(e.key!=='Tab') return;
        const nodes=[...e.currentTarget.querySelectorAll<HTMLElement>('input,button,select,textarea,a[href],[tabindex]')].filter(n=>n.tabIndex>=0&&!n.matches(':disabled')&&n.getClientRects().length);
        const first=nodes[0],last=nodes[nodes.length-1];
        if(!first){e.preventDefault();return;}
        if(e.shiftKey && (e.target===first||e.target===box.current)){e.preventDefault();last.focus();}
        else if(!e.shiftKey && e.target===last){e.preventDefault();first.focus();}
      }}>{children}</div>
    </div>
  );
}
