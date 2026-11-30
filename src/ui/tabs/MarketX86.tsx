import { X86_CLOSED, X86_ROUTES } from '../../data/x86/events';
import { t } from '../../i18n/t';
import { fmtMoney, gameYf, rivalActive, x86Mult, x86OpenRoute, x86Route, x86Share } from '../../sim';
import type { GameState } from '../../types/state';
import { Card } from '../chrome/Kit';

export function X86Card({ S, onLicense }: { S: GameState; onLicense: () => void }) {
  const yf = gameYf(S);
  const X = S.x86!;
  const open = x86OpenRoute(S, yf);
  const who = S.rivals.filter((r) => rivalActive(r) && x86Share(S, r.id) > 0).map((r) => r.name);
  if (X.licensed) who.unshift(S.company.name);
  return (
    <Card title={t('x86Title')}>
      <p className="text-xs">{t('x86Text', { m: '×' + x86Mult(S, 1, yf).toFixed(2), who: who.join(', ') || '—' })}</p>
      {X.licensed ? (
        <p className="text-good">{t('x86Have_' + X.route, { m: x86Mult(S, X.share || 0, yf).toFixed(2), r: Math.round((X.royalty || 0) * 100) })}</p>
      ) : null}
      {X.licensed && X.route === 'clone' && X.suit && !X.suit.done ? (
        <p className="text-warn">
          ⚖{' '}
          {t('x86SuitNow', {
            n: (X.suit.n || 0) + 1,
            m: Math.max(1, Math.ceil((X.suit.verdict - S.day) / 30)),
            c: fmtMoney(x86Route('clone')?.legalM || 0),
          })}
        </p>
      ) : null}
      <table className="w-full text-xs">
        <tbody>
          {X86_ROUTES.map((r) => {
            const st = (X.failed || []).includes(r.id) ? (
              <span className="text-bad">{t('x86StFailed')}</span>
            ) : X.licensed && X.route === r.id ? (
              <span className="text-good">{t('x86StYours')}</span>
            ) : open && open.id === r.id ? (
              <button className="btn primary" disabled={S.company.cash < r.fee} onClick={onLicense}>
                {t('x86Do_' + r.id, { fee: fmtMoney(r.fee) })}
              </button>
            ) : yf >= r.to ? (
              <span className="text-muted">{t('x86StClosed')}</span>
            ) : (
              <span className="text-muted">{t('x86StSoon', { y: Math.floor(r.from) })}</span>
            );
            return (
              <tr key={r.id}>
                <td>
                  <b>{t('x86R_' + r.id)}</b>{' '}
                  <span className="text-muted">
                    {Math.floor(r.from)}–{Math.ceil(r.to) - 1}
                  </span>
                  <div className="text-muted text-[11px]">
                    {t('x86RD_' + r.id, {
                      fee: fmtMoney(r.fee),
                      r: Math.round(r.royalty * 100),
                      s: Math.round(r.share * 100),
                      legal: fmtMoney(r.legalM || 0),
                    })}
                  </div>
                </td>
                <td>{st}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="text-muted text-[11px]">{yf >= X86_CLOSED ? t('x86DoorClosed') : t('x86DoorNote')}</p>
    </Card>
  );
}
