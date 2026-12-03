import { useShell } from '../game/store';
import { DesignSpecForm } from '../design/DesignSpecForm';
import { PlatformPanel } from '../design/PlatformPanel';
import { DesignEstimate } from '../design/DesignEstimate';
import { designCtx } from '../design/context';

/** 0.0.5b: two-column master screen — spec + platform on the left, sticky result panel on the right. */
export function DesignTab() {
  const { sh, bump } = useShell('month');
  const c = designCtx(sh, bump);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_380px] max-[1100px]:grid-cols-1 gap-3 items-start">
      <div className="flex flex-col gap-3 min-w-0">
        <DesignSpecForm c={c} />
        <PlatformPanel c={c} />
      </div>
      <div className="sticky top-0 min-w-0">
        <DesignEstimate c={c} />
      </div>
    </div>
  );
}
