import { FOUNDERS } from '../../data/founders';
import { t } from '../../i18n/t';
import { Icon, type IconName } from '../chrome/Icons';

export function FounderPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <section className="card mb-0 lg:col-span-2" data-testid="founder-picker">
      <div className="caps mb-2">{t('fnd_title')}</div>
      <div className="grid grid-cols-4 lg:grid-cols-7 gap-2">
        {FOUNDERS.map((f) => (
          <button
            key={f.id}
            data-testid={'founder-' + f.id}
            data-tip={t('fnd_' + f.id + '_who')}
            aria-pressed={value === f.id}
            className={'flex flex-col items-center gap-1.5 rounded-[10px] border px-2 py-2.5 cursor-pointer text-center ' + (value === f.id ? 'border-accent bg-accent-tint' : 'border-line bg-bg2 hover:border-line2')}
            onClick={() => onChange(f.id)}
          >
            <Icon name={f.icon as IconName} size={22} className={value === f.id ? 'text-accent' : 'text-muted'} />
            <b className="text-[12px] leading-tight">{t('fnd_' + f.id)}</b>
          </button>
        ))}
      </div>
      <div className="grid md:grid-cols-2 gap-3 mt-3 text-[12px]" data-testid="founder-detail">
        <div className="rounded-lg border border-good/40 bg-good/5 px-3 py-2"><span className="caps text-good">▲ {t('fnd_pros')}</span><div className="mt-0.5">{t('fnd_' + value + '_pro')}</div></div>
        <div className="rounded-lg border border-warn/40 bg-warn/5 px-3 py-2"><span className="caps text-warn">▼ {t('fnd_cons')}</span><div className="mt-0.5">{t('fnd_' + value + '_con')}</div></div>
      </div>
    </section>
  );
}
