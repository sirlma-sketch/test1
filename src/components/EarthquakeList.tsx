import { useEffect, useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ChevronDown, MapPin } from 'lucide-react';
import {
  EarthquakeItem,
  FeedStatus,
  formatKstDateTime,
  getDepthStyle,
  isFiniteNumber,
} from '../lib/earthquake';

export type SortOrder = 'latest' | 'magnitude';

const PAGE_SIZE = 20;

interface EarthquakeListProps {
  earthquakes: EarthquakeItem[];
  status: FeedStatus;
  selectedId: string | null;
  onSelectEarthquake: (item: EarthquakeItem) => void;
}

export default function EarthquakeList({
  earthquakes,
  status,
  selectedId,
  onSelectEarthquake,
}: EarthquakeListProps) {
  const [sortOrder, setSortOrder] = useState<SortOrder>('latest');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);

  // Reset visible slice to initial page size when filtered results or sort order change.
  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [earthquakes, sortOrder]);

  const sortedEarthquakes = useMemo(() => {
    const copy = [...earthquakes];
    copy.sort((a, b) => {
      if (sortOrder === 'latest') {
        const aTime = isFiniteNumber(a.timeMs) ? a.timeMs : -Infinity;
        const bTime = isFiniteNumber(b.timeMs) ? b.timeMs : -Infinity;
        if (bTime !== aTime) {
          return bTime - aTime;
        }
        const aMag = isFiniteNumber(a.magnitude) ? a.magnitude : -Infinity;
        const bMag = isFiniteNumber(b.magnitude) ? b.magnitude : -Infinity;
        return bMag - aMag;
      }

      const aMag = isFiniteNumber(a.magnitude) ? a.magnitude : -Infinity;
      const bMag = isFiniteNumber(b.magnitude) ? b.magnitude : -Infinity;
      if (bMag !== aMag) {
        return bMag - aMag;
      }
      const aTime = isFiniteNumber(a.timeMs) ? a.timeMs : -Infinity;
      const bTime = isFiniteNumber(b.timeMs) ? b.timeMs : -Infinity;
      return bTime - aTime;
    });
    return copy;
  }, [earthquakes, sortOrder]);

  const visibleEarthquakes = useMemo(
    () => sortedEarthquakes.slice(0, visibleLimit),
    [sortedEarthquakes, visibleLimit],
  );

  const totalCount = sortedEarthquakes.length;
  const shownCount = visibleEarthquakes.length;
  const remainingCount = Math.max(0, totalCount - shownCount);
  const isReady = status === 'success' || status === 'empty';

  return (
    <section
      aria-label="조건에 맞는 지진 목록"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h2 className="text-base font-semibold text-slate-900">
              지진 목록
            </h2>
            <p className="text-xs text-slate-600 tabular-nums">
              {status === 'loading' && '지진 목록을 불러오는 중입니다.'}
              {status === 'error' &&
                '데이터를 불러오지 못해 목록을 표시할 수 없습니다.'}
              {isReady &&
                `전체 ${totalCount}건 중 ${shownCount}건 표시 · 항목을 선택하면 지도로 이동합니다.`}
            </p>
          </div>

          <div
            role="group"
            aria-label="지진 목록 정렬 방식"
            className="inline-flex w-fit items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
          >
            <span className="inline-flex items-center gap-1 px-2 text-xs font-medium text-slate-500">
              <ArrowDownWideNarrow className="h-3.5 w-3.5" aria-hidden="true" />
              <span>정렬</span>
            </span>
            <button
              type="button"
              aria-pressed={sortOrder === 'latest'}
              onClick={() => setSortOrder('latest')}
              className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer ${
                sortOrder === 'latest'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              최신순
            </button>
            <button
              type="button"
              aria-pressed={sortOrder === 'magnitude'}
              onClick={() => setSortOrder('magnitude')}
              className={`min-h-8 rounded-md px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer ${
                sortOrder === 'magnitude'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              규모 큰 순
            </button>
          </div>
        </div>

        {status === 'loading' && (
          <p className="py-6 text-center text-sm text-slate-500">
            지진 자료를 불러오는 중입니다...
          </p>
        )}

        {status === 'error' && (
          <p className="py-6 text-center text-sm text-red-700">
            네트워크 또는 응답 오류로 지진 목록을 불러오지 못했습니다.
          </p>
        )}

        {isReady && totalCount === 0 && (
          <p className="py-6 text-center text-sm text-slate-600">
            현재 조건에 맞는 지진이 없습니다. 기간을 늘리거나 최소 규모를 낮춰
            보세요.
          </p>
        )}

        {isReady && visibleEarthquakes.length > 0 && (
          <ul className="divide-y divide-slate-200">
            {visibleEarthquakes.map((item) => {
              const depthStyle = getDepthStyle(item.depthKm);
              const isSelected = selectedId === item.id;

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectEarthquake(item)}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`flex w-full flex-col gap-2 px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4 cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50/80'
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex min-w-0 flex-col gap-1">
                      <div className="flex items-start gap-2">
                        <MapPin
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            isSelected ? 'text-sky-600' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-slate-900 break-words">
                          {item.place ?? '위치 설명이 없습니다.'}
                        </span>
                      </div>
                      <span className="pl-6 text-xs text-slate-500 tabular-nums">
                        {formatKstDateTime(item.timeMs)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-6 text-xs sm:shrink-0 sm:pl-0 sm:text-right">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-slate-500">규모</span>
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {item.magnitude !== null
                            ? item.magnitude.toFixed(1)
                            : '값 없음'}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full border ${depthStyle.swatchClass}`}
                        />
                        <span className="text-slate-500">깊이</span>
                        <span className="font-medium text-slate-900 tabular-nums">
                          {item.depthKm !== null
                            ? `${item.depthKm.toFixed(1)} km`
                            : '값 없음'}
                        </span>
                        <span className="text-slate-500">
                          ({depthStyle.label})
                        </span>
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {isReady && remainingCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3.5">
            <span className="text-xs text-slate-500 tabular-nums">
              전체 {totalCount}건 중 {shownCount}건 표시 중 (남은 {remainingCount}건)
            </span>
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-800 transition-colors hover:border-sky-400 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                더 보기 ({Math.min(PAGE_SIZE, remainingCount)}건 추가)
              </span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
