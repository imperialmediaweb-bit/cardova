import type { ReactNode } from 'react';

export function Board({
  children,
  className = '',
  flip = true,
}: {
  children: ReactNode;
  className?: string;
  flip?: boolean;
}) {
  return (
    <div className={`lb-frame ${className}`} {...(flip ? { 'data-board': '' } : {})}>
      <span className="lb-rivet tl" />
      <span className="lb-rivet tr" />
      <span className="lb-rivet bl" />
      <span className="lb-rivet br" />
      <div className="lb-felt">{children}</div>
    </div>
  );
}

export function Row({
  left,
  right,
  dim,
  flap = true,
}: {
  left: ReactNode;
  right: ReactNode;
  dim?: boolean;
  flap?: boolean;
}) {
  return (
    <div className={`lb-row ${dim ? 'dim' : ''}`}>
      <span {...(flap && typeof left === 'string' ? { 'data-flap': '' } : {})}>{left}</span>
      <span className="lb-lead" />
      <span {...(flap && typeof right === 'string' ? { 'data-flap': '' } : {})}>{right}</span>
    </div>
  );
}
