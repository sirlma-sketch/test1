import {
  DEPTH_LEGEND_ITEMS,
  DepthCategoryKey,
  EarthquakeItem,
  FeedStatus,
  getDepthStyle,
} from '../lib/earthquake';
import {
  BOUNDARY_CATEGORY_ORDER,
  BOUNDARY_STYLES,
} from '../lib/plateBoundaries';

interface MapLegendProps {
  earthquakes: EarthquakeItem[];
  status: FeedStatus;
}

const MAGNITUDE_SAMPLES = [
  { label: '규모 2.5', detail: '반지름 4px (값 없음 포함)', sizeClass: 'h-2 w-2' },
  { label: '규모 4.5', detail: '반지름 10px', sizeClass: 'h-5 w-5' },
  { label: '규모 6.5', detail: '반지름 16px', sizeClass: 'h-8 w-8' },
  { label: '규모 8.5 이상', detail: '반지름 22px (최대)', sizeClass: 'h-11 w-11' },
];

export default function MapLegend({ earthquakes, status }: MapLegendProps) {
  const showCounts = status === 'success' || status === 'empty';
  const depthCounts: Record<DepthCategoryKey, number> = {
    shallow: 0,
    intermediate: 0,
    deep: 0,
    unknown: 0,
  };

  let negativeDepthCount = 0;

  for (const item of earthquakes) {
    const style = getDepthStyle(item.depthKm);
    depthCounts[style.key] += 1;
    if (item.depthKm !== null && item.depthKm < 0) {
      negativeDepthCount += 1;
    }
  }

  return (
    <aside
      aria-label="지진 규모·깊이 및 판 경계 범례"
      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-col gap-5">
        <section
          aria-labelledby="magnitude-legend-heading"
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <h2
              id="magnitude-legend-heading"
              className="text-sm font-semibold text-slate-900"
            >
              규모 크기 범례 (원 크기)
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              규모가 클수록 원의 반지름이 커집니다. 규모 정보가 없으면{' '}
              <span className="font-medium text-slate-800">값 없음</span>으로
              표시합니다.
            </p>
          </div>

          <ul className="flex flex-col gap-2">
            {MAGNITUDE_SAMPLES.map((sample) => (
              <li
                key={sample.label}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center">
                    <span
                      aria-hidden="true"
                      className={`inline-block rounded-full border border-slate-500 bg-slate-200/80 ${sample.sizeClass}`}
                    />
                  </div>
                  <span className="font-medium text-slate-800 tabular-nums">
                    {sample.label}
                  </span>
                </div>
                <span className="text-right text-slate-500 tabular-nums">
                  {sample.detail}
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-col gap-1.5 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-600">
            <p>
              원 반지름은 화면상 시각적 비교를 위한 제한된 식을 사용한 것이며,
              실제 에너지 비율이나 피해 반경을 뜻하지 않습니다.
            </p>
            <p className="font-medium text-slate-700">
              규모는 지진의 크기를 나타내는 값이고, 진도는 장소에 따라 달라지는
              흔들림의 정도입니다.
            </p>
          </div>
        </section>

        <section
          aria-labelledby="depth-legend-heading"
          className="flex flex-col gap-3 border-t border-slate-200 pt-4"
        >
          <div className="flex flex-col gap-1">
            <h2
              id="depth-legend-heading"
              className="text-sm font-semibold text-slate-900"
            >
              지진 깊이 범례 (원 색상)
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              원 색상은 위험 등급이 아니라 지진이 일어난 깊이 구간을 구분하기 위한
              표시입니다.
            </p>
          </div>

          <ul className="flex flex-col gap-2">
            {DEPTH_LEGEND_ITEMS.map((item) => (
              <li
                key={item.key}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    aria-hidden="true"
                    className={`inline-block h-3.5 w-3.5 shrink-0 rounded-full border ${item.swatchClass}`}
                  />
                  <span className="font-medium text-slate-800">
                    {item.label}
                  </span>
                  <span className="text-slate-500">({item.colorLabel})</span>
                </div>
                <span className="font-medium text-slate-700 tabular-nums">
                  {showCounts ? `${depthCounts[item.key]}건` : '-'}
                </span>
              </li>
            ))}
          </ul>

          <p className="border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-600">
            원자료의 음수(-) 깊이는 0으로 바꾸지 않고 그대로 유지하며, 해수면 등
            기준면이나 깊이 추정값과 관련될 수 있습니다.
            {showCounts && negativeDepthCount > 0 && (
              <span className="ml-1 font-medium text-slate-800 tabular-nums">
                (현재 음수 깊이 {negativeDepthCount}건 포함)
              </span>
            )}
          </p>
        </section>

        <section
          aria-labelledby="plate-legend-heading"
          className="flex flex-col gap-3 border-t border-slate-200 pt-4"
        >
          <div className="flex flex-col gap-1">
            <h2
              id="plate-legend-heading"
              className="text-sm font-semibold text-slate-900"
            >
              판 경계 범례 (선 색상·모양)
            </h2>
            <p className="text-xs leading-relaxed text-slate-600">
              판 경계는 선의 색상과 모양으로 구분하며, 판 경계 표시를 켰을 때
              지진 원 아래에 그려집니다.
            </p>
          </div>

          <ul className="flex flex-col gap-2">
            {BOUNDARY_CATEGORY_ORDER.map((key) => {
              const style = BOUNDARY_STYLES[key];
              return (
                <li
                  key={style.key}
                  className="flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <svg
                      width="32"
                      height="10"
                      viewBox="0 0 32 10"
                      className="shrink-0"
                      aria-hidden="true"
                    >
                      <line
                        x1="1"
                        y1="5"
                        x2="31"
                        y2="5"
                        stroke={style.color}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={style.dashArray}
                      />
                    </svg>
                    <span className="font-medium text-slate-800">
                      {style.labelKo}
                    </span>
                  </div>
                  <span className="text-right text-slate-500">
                    {style.lineDescriptionKo}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-700">
            판 경계는 참고 모델입니다. 지진은 판 내부에서도 발생할 수 있으며, 이
            지도는 미래 지진을 예측하지 않습니다.
          </p>
        </section>
      </div>
    </aside>
  );
}
