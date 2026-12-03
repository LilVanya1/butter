
import { t } from '../../i18n/t';
import { Card, } from '../chrome/Kit';
import { useShell, } from '../game/store';
import { launch } from '../design/draft';
import { DesignSpecForm } from '../design/DesignSpecForm';
import { PlatformPanel } from '../design/PlatformPanel';
import { DesignEstimate } from '../design/DesignEstimate';
import { designCtx } from '../design/context';

export function DesignTab() {
  const { sh, bump } = useShell('month');
  const c = designCtx(sh, bump);
  const { S, d, e } = c;
  return (
    <>
      <DesignSpecForm c={c} />
      <PlatformPanel c={c} />
      <DesignEstimate c={c} />
      <Card>
        <div className="flex justify-end gap-2 items-center">
          <span className="text-muted text-[11px]">{t('designTip')}</span>
          <button className="btn primary big" data-testid="design-start" disabled={e.errors.length > 0} onClick={() => launch(sh, S, d, bump)}>
            {t('startDesign')}
          </button>
        </div>
      </Card>
    </>
  );
}
