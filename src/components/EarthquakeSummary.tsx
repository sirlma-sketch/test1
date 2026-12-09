import {
  DEPTH_LEGEND_ITEMS,
  DepthCategoryKey,
  EarthquakeItem,
  FeedStatus,
  getDepthStyle,
  getMaxValidMagnitude,
  isFiniteNumber,
} from '../lib/earthquake';

interface EarthquakeSummaryProps {
  earthquakes: EarthquakeItem[];
  status: FeedStatus;
}

export default function EarthquakeSummary({
  earthquakes,
  status,
}: EarthquakeSummaryProps) {
  const isReady = status === 'success' || status === 'empty';
  const totalCount = earthquakes.length;
  const maxMagnitude = getMaxValidMagnitude(earthquakes);

  let missingMagnitudeCount = 0;
  const depthCounts: Record<DepthCategoryKey, number> = {
    shallow: 0,
    intermediate: 0,
    deep: 0,
    unknown: 0,
  };

  for (const item of earthquakes) {
    if (!isFiniteNumber(item.magnitude)) {
      missingMagnitudeCount += 1;
    }
    const style = getDepthStyle(item.depthKm);
    depthCounts[style.key] += 1;
  }

  return (
    <section
      aria-label="선택 조건 지진 요약"
      className="grid grid-cols-1 gap-4 md:grid-cols-3"
    >
      <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-xs font-semibold text-slate-500">
            조건에 맞는 지진 수
          </h2>
          <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {status === 'loading'
              ? '불러오는 중'
              : status === 'error'
                ? '확인 불가'
                : `${totalCount}건`}
          </p>
        </div>
        <p className="text-xs leading-relaxed text-slate-500">
          목록 일부만 펼친 상태에서도 지도와 요약은 선택한 조건 전체를 기준으로
          집계합니다.
        </p>
      </div>

      <div className="flex flex-col justify-between gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <h2 className="text-xs font-semibold text-slate-500">최대 규모</h2>
          <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {status === 'loading'
              ? '계산 중'
              : status === 'error'
                ? '확인 불가'
                : maxMagnitude !== null
                  ? maxMagnitude.toFixed(1)
                  : '해당 없음'}
          </p>
        </div>
        <p className="text-xs leading-relaxed text-slate-500 tabular-nums">
          {isReady
            ? missingMagnitudeCount > 0
              ? `규모 누락(값 없음) ${missingMagnitudeCount}건은 최댓값 계산에서 제외했습니다.`
              : '유효한 규모 값만을 기준으로 계산합니다.'
            : '유효한 규모 값만을 기준으로 계산합니다.'}
        </p>
      </div>

      <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-xs font-semibold text-slate-500">
            깊이 구간별 건수
          </h2>
          {isReady && (
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              정보 없음 {depthCounts.unknown}건
            </span>
          )}
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          {DEPTH_LEGEND_ITEMS.map((item) => (
            <div
              key={item.key}
              className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1 last:border-b-0"
            >
              <dt className="flex items-center gap-1.5 text-slate-700">
                <span
                  aria-hidden="true"
                  className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full border ${item.swatchClass}`}
                />
                <span className="truncate">{item.label}</span>
              </dt>
              <dd className="font-semibold text-slate-900 tabular-nums shrink-0">
                {isReady ? `${depthCounts[item.key]}건` : '-'}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
