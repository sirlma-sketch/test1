import { AlertTriangle, Layers, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import {
  DEPTH_FILTER_OPTIONS,
  DepthFilterKey,
  FeedStatus,
  MIN_MAGNITUDE_OPTIONS,
  PERIOD_OPTIONS,
  PeriodKey,
  getDepthFilterLabel,
  getPeriodOption,
} from '../lib/earthquake';
import {
  BOUNDARY_CATEGORY_ORDER,
  BOUNDARY_STYLES,
  BoundaryCategoryKey,
  PlateBoundaryStatus,
} from '../lib/plateBoundaries';

interface FilterControlsProps {
  period: PeriodKey;
  minMagnitude: number;
  depthFilter: DepthFilterKey;
  status: FeedStatus;
  matchingCount: number;
  onPeriodChange: (period: PeriodKey) => void;
  onMinMagnitudeChange: (minMag: number) => void;
  onDepthFilterChange: (depth: DepthFilterKey) => void;
  onResetFilters: () => void;
  showPlateBoundaries: boolean;
  plateStatus: PlateBoundaryStatus;
  plateErrorMessage: string | null;
  plateTotalCount: number;
  visibleBoundaryCategories: Record<BoundaryCategoryKey, boolean>;
  onTogglePlateBoundaries: () => void;
  onToggleBoundaryCategory: (category: BoundaryCategoryKey) => void;
  onRetryPlateBoundaries: () => void;
}

export default function FilterControls({
  period,
  minMagnitude,
  depthFilter,
  status,
  matchingCount,
  onPeriodChange,
  onMinMagnitudeChange,
  onDepthFilterChange,
  onResetFilters,
  showPlateBoundaries,
  plateStatus,
  plateErrorMessage,
  plateTotalCount,
  visibleBoundaryCategories,
  onTogglePlateBoundaries,
  onToggleBoundaryCategory,
  onRetryPlateBoundaries,
}: FilterControlsProps) {
  const periodLabel = getPeriodOption(period).label;
  const depthLabel = getDepthFilterLabel(depthFilter);

  return (
    <section
      aria-label="지진 조회 조건 및 판 경계 설정"
      className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end lg:gap-5">
            <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
              <span className="text-xs font-semibold text-slate-700">기간</span>
              <div
                role="group"
                aria-label="조회 기간 선택"
                className="inline-flex w-fit flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1"
              >
                {PERIOD_OPTIONS.map((option) => {
                  const isActive = option.key === period;
                  return (
                    <button
                      key={option.key}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onPeriodChange(option.key)}
                      className={`min-h-9 rounded-md px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-sky-700 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="min-magnitude-select"
                className="text-xs font-semibold text-slate-700"
              >
                최소 규모
              </label>
              <select
                id="min-magnitude-select"
                value={minMagnitude.toFixed(1)}
                onChange={(event) => {
                  const parsed = Number(event.target.value);
                  if (Number.isFinite(parsed) && parsed >= 2.5) {
                    onMinMagnitudeChange(parsed);
                  }
                }}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 tabular-nums transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              >
                {MIN_MAGNITUDE_OPTIONS.map((mag) => (
                  <option key={mag} value={mag.toFixed(1)}>
                    규모 {mag.toFixed(1)} 이상
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="depth-filter-select"
                className="text-xs font-semibold text-slate-700"
              >
                깊이 구간
              </label>
              <select
                id="depth-filter-select"
                value={depthFilter}
                onChange={(event) =>
                  onDepthFilterChange(event.target.value as DepthFilterKey)
                }
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
              >
                {DEPTH_FILTER_OPTIONS.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer lg:self-end"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>조건 초기화</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-200 pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={showPlateBoundaries}
                onClick={onTogglePlateBoundaries}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer ${
                  showPlateBoundaries
                    ? 'border-sky-600 bg-sky-50 text-sky-800'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                }`}
              >
                <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>판 경계 표시: {showPlateBoundaries ? '켜짐' : '꺼짐'}</span>
              </button>

              {plateStatus === 'loading' && (
                <span className="inline-flex items-center gap-1.5 text-xs text-sky-700">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  <span>판 경계 자료 불러오는 중...</span>
                </span>
              )}

              {plateStatus === 'success' && (
                <span className="text-xs text-slate-600 tabular-nums">
                  판 경계 자료 준비 완료 ({plateTotalCount}개 선분)
                </span>
              )}

              {plateStatus === 'error' && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-red-700">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{plateErrorMessage ?? '판 경계 자료를 불러오지 못했습니다.'}</span>
                  <button
                    type="button"
                    onClick={onRetryPlateBoundaries}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>다시 불러오기</span>
                  </button>
                </div>
              )}
            </div>

            {!showPlateBoundaries && plateStatus === 'idle' && (
              <span className="text-xs text-slate-500">
                판 경계를 켜면 경계 종류를 선택할 수 있습니다.
              </span>
            )}
          </div>

          <fieldset
            disabled={!showPlateBoundaries}
            className={`flex flex-wrap items-center gap-x-5 gap-y-2 transition-opacity ${
              showPlateBoundaries ? 'opacity-100' : 'opacity-50'
            }`}
          >
            <legend className="sr-only">판 경계 종류별 표시 선택</legend>
            {BOUNDARY_CATEGORY_ORDER.map((categoryKey) => {
              const style = BOUNDARY_STYLES[categoryKey];
              const checked = visibleBoundaryCategories[categoryKey];
              return (
                <label
                  key={style.key}
                  className={`inline-flex min-h-9 items-center gap-2 text-xs sm:text-sm ${
                    showPlateBoundaries
                      ? 'cursor-pointer text-slate-800'
                      : 'cursor-not-allowed text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!showPlateBoundaries}
                    onChange={() => onToggleBoundaryCategory(style.key)}
                    className="h-4 w-4 rounded border-slate-300 text-sky-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
                  />
                  <svg
                    width="22"
                    height="8"
                    viewBox="0 0 22 8"
                    className="shrink-0"
                    aria-hidden="true"
                  >
                    <line
                      x1="1"
                      y1="4"
                      x2="21"
                      y2="4"
                      stroke={style.color}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeDasharray={style.dashArray}
                    />
                  </svg>
                  <span className="whitespace-nowrap">{style.labelKo}</span>
                </label>
              );
            })}
          </fieldset>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-slate-200 pt-3.5 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-slate-700">
              <span className="font-semibold text-slate-900">현재 조건</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>{periodLabel}</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="tabular-nums">
                규모 {minMagnitude.toFixed(1)} 이상
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>깊이 {depthLabel}</span>
            </div>

            <div className="font-semibold tabular-nums">
              {status === 'loading' && (
                <span className="text-sky-700">조건에 맞는 지진 불러오는 중</span>
              )}
              {status === 'error' && (
                <span className="text-red-700">
                  데이터 불러오기 실패 (건수 확인 불가)
                </span>
              )}
              {(status === 'success' || status === 'empty') && (
                <span className="text-slate-900">
                  조건에 맞는 전체 지진 {matchingCount}건
                </span>
              )}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-slate-500">
            이 개수는 현재 지도 화면 안쪽만의 개수가 아니라, 선택한 기간·최소
            규모·깊이 조건 전체에 해당하는 지진 수입니다.
          </p>

          {status !== 'loading' && status !== 'error' && matchingCount === 0 && (
            <p className="pt-1 text-xs sm:text-sm font-medium text-amber-700">
              현재 조건에 맞는 지진이 없습니다. 기간을 늘리거나 최소 규모를 낮춰
              보세요.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
