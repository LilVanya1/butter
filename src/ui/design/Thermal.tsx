import { HEAT } from '../../data/economy';
import { t } from '../../i18n/t';
import { fmtFreq } from '../../sim';
import type { DesignEval } from '../../types/design';

export type OperatingPoint = Pick<DesignEval, 'temp' | 'power'>;
const ambient = 25; // Same reference as evalDesign.

// Preview only. Calibrate the default peak to the game's package temperature.
// Reserve 30% of the rise above ambient for local density and shared edges.
export function estimateLocal(temp: number, heat: number, basePeak: number) {
  return ambient + (temp - ambient) * (0.7 + 0.3 * heat / basePeak);
}

export const degrees = (value: number) => value.toFixed(1) + ' °C';
const ramp = ['#20457c', '#12769c', '#23978b', '#e0b549', '#f37a30', '#de3633', '#a81942'];

export function temperatureColor(relative: number) {
  const level = Math.min(6, Math.max(0, relative * 6));
  const i = Math.floor(level);
  return `color-mix(in srgb, ${ramp[i]}, ${ramp[Math.min(6,i+1)]} ${100 * (level-i)}%)`;
}

export function TemperatureScale({ low, high }: { low: number; high: number }) {
  return <div className="flex items-center gap-2 text-xs num text-ink2">
    {degrees(low)}
    <span className="flex-1 h-1.5 rounded-xs" style={{ background: 'linear-gradient(to right,' + ramp.join(',') + ')' }}/>
    {degrees(high)}
  </div>;
}

export function Telemetry({ point, freq }: { point: OperatingPoint; freq: number }) {
  const { power, temp } = point;
  const margin = HEAT.l1 - temp;
  const tone = temp >= HEAT.l3 ? 'text-bad' : margin <= 0 ? 'text-warn' : 'text-accent';
  return <div className="flex flex-wrap gap-x-6 gap-y-1 items-center text-xs text-muted">
    <div>{t('pv_freq')}<div className="num text-sm text-ink">{fmtFreq(freq)}</div></div>
    <div>{t('pv_power')}<div className="num text-sm text-ink">{power.toFixed(power < 10 ? 2 : 1)} W</div></div>
    <div className="border-l border-line pl-4">
      {t('fp_chipTemp')}
      <div className={'num text-lg font-semibold leading-6 ' + tone} data-testid="die-temp">{degrees(temp)}</div>
    </div>
    <div className="min-w-32">
      <div className="flex gap-2 justify-between">
        {t(margin >= 0 ? 'fp_margin' : 'fp_over', { limit: HEAT.l1 })}
        <b className={tone}>{degrees(Math.abs(margin))}</b>
      </div>
      <div className="h-1.5 mt-2 bg-line relative" role="meter" aria-label={t('fp_chipTemp')} aria-valuemin={ambient}
        aria-valuemax={Math.max(temp, HEAT.l3)} aria-valuenow={temp}>
        <div className={'h-full bg-current ' + tone} style={{width: 100 * (temp-ambient)/(Math.max(temp, HEAT.l3)-ambient) + '%'}}/>
        <span className="absolute -top-1 h-3.5 border-l border-ink" style={{left: 100 * (HEAT.l1-ambient)/(Math.max(temp, HEAT.l3)-ambient) + '%'}}/>
      </div>
    </div>
  </div>;
}
