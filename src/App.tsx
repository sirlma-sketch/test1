import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleSlash,
  ExternalLink,
  Layers,
  List,
  Loader2,
  Map as MapIcon,
  RefreshCw,
} from 'lucide-react';
import ClassroomInquiryPanel from './components/ClassroomInquiryPanel';
import EarthquakeList from './components/EarthquakeList';
import EarthquakeSummary from './components/EarthquakeSummary';
import FilterControls from './components/FilterControls';
import MapLegend from './components/MapLegend';
import WorldMap from './components/WorldMap';
import {
  DEFAULT_DEPTH_FILTER,
  DEFAULT_MIN_MAGNITUDE,
  DEFAULT_PERIOD,
  DepthFilterKey,
  EarthquakeFeedData,
  EarthquakeItem,
  FEED_CACHE_TTL_MS,
  FeedStatus,
  PeriodKey,
  filterEarthquakes,
  formatKstDateTime,
  getDepthFilterLabel,
  getMaxValidMagnitude,
  getPeriodOption,
  parseUsgsGeoJson,
} from './lib/earthquake';
import {
  BoundaryCategoryKey,
  PLATE_BOUNDARIES_SERVICE_URL,
  PlateBoundariesData,
  PlateBoundaryStatus,
  fetchPlateBoundaries,
} from './lib/plateBoundaries';

const INITIAL_BOUNDARY_CATEGORIES: Record<BoundaryCategoryKey, boolean> = {
  convergent: true,
  divergent: true,
  transform: true,
  other: true,
};

export default function App() {
  const [period, setPeriod] = useState<PeriodKey>(DEFAULT_PERIOD);
  const [minMagnitude, setMinMagnitude] = useState<number>(DEFAULT_MIN_MAGNITUDE);
  const [depthFilter, setDepthFilter] =
    useState<DepthFilterKey>(DEFAULT_DEPTH_FILTER);

  const [status, setStatus] = useState<FeedStatus>('loading');
  const [feedData, setFeedData] = useState<EarthquakeFeedData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [showPlateBoundaries, setShowPlateBoundaries] = useState<boolean>(false);
  const [visibleBoundaryCategories, setVisibleBoundaryCategories] = useState<
    Record<BoundaryCategoryKey, boolean>
  >(INITIAL_BOUNDARY_CATEGORIES);
  const [plateStatus, setPlateStatus] = useState<PlateBoundaryStatus>('idle');
  const [plateData, setPlateData] = useState<PlateBoundariesData | null>(null);
  const [plateErrorMessage, setPlateErrorMessage] = useState<string | null>(null);

  const [mobileTab, setMobileTab] = useState<'map' | 'list'>('map');
  const [selectedEarthquakeId, setSelectedEarthquakeId] = useState<string | null>(
    null,
  );
  const [focusRequest, setFocusRequest] = useState<{
    id: string;
    nonce: number;
  } | null>(null);

  const cacheRef = useRef<Partial<Record<PeriodKey, EarthquakeFeedData>>>({});
  const activePeriodRef = useRef<PeriodKey>(DEFAULT_PERIOD);
  const requestIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const inFlightPeriodRef = useRef<PeriodKey | null>(null);

  const plateFetchingRef = useRef<boolean>(false);
  const plateAbortRef = useRef<AbortController | null>(null);

  const loadPeriodFeed = useCallback(
    async (targetPeriod: PeriodKey, options: { forceRefresh: boolean }) => {
      if (
        options.forceRefresh &&
        inFlightPeriodRef.current === targetPeriod
      ) {
        return;
      }

      const cached = cacheRef.current[targetPeriod];
      const now = Date.now();
      const isCacheFresh =
        !options.forceRefresh &&
        cached !== undefined &&
        now - cached.fetchedAtMs < FEED_CACHE_TTL_MS;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      const requestId = ++requestIdRef.current;

      if (isCacheFresh && cached) {
        inFlightPeriodRef.current = null;
        if (activePeriodRef.current === targetPeriod) {
          setFeedData(cached);
          setErrorMessage(null);
          setStatus(cached.earthquakes.length > 0 ? 'success' : 'empty');
        }
        return;
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      inFlightPeriodRef.current = targetPeriod;

      if (activePeriodRef.current === targetPeriod) {
        setStatus('loading');
        setFeedData(null);
        setErrorMessage(null);
      }

      const periodOption = getPeriodOption(targetPeriod);

      try {
        const response = await fetch(periodOption.url, {
          method: 'GET',
          headers: {
            Accept: 'application/geo+json, application/json',
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`USGS 응답 오류 (HTTP ${response.status})`);
        }

        const rawJson: unknown = await response.json();

        if (controller.signal.aborted) {
          return;
        }

        const parsed = parseUsgsGeoJson(rawJson, Date.now());
        cacheRef.current[targetPeriod] = parsed;

        if (
          requestId !== requestIdRef.current ||
          activePeriodRef.current !== targetPeriod
        ) {
          return;
        }

        setFeedData(parsed);
        setErrorMessage(null);
        setStatus(parsed.earthquakes.length > 0 ? 'success' : 'empty');
      } catch (error: unknown) {
        if (
          controller.signal.aborted ||
          (error instanceof DOMException && error.name === 'AbortError')
        ) {
          return;
        }

        if (
          requestId !== requestIdRef.current ||
          activePeriodRef.current !== targetPeriod
        ) {
          return;
        }

        setFeedData(null);
        setErrorMessage(
          `${periodOption.label} USGS 지진 자료를 불러오지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.`,
        );
        setStatus('error');
      } finally {
        if (requestId === requestIdRef.current) {
          inFlightPeriodRef.current = null;
          if (abortControllerRef.current === controller) {
            abortControllerRef.current = null;
          }
        }
      }
    },
    [],
  );

  const loadPlateBoundaries = useCallback(async () => {
    if (plateFetchingRef.current) {
      return;
    }

    plateFetchingRef.current = true;
    setPlateStatus('loading');
    setPlateErrorMessage(null);

    const controller = new AbortController();
    plateAbortRef.current = controller;

    try {
      const data = await fetchPlateBoundaries(controller.signal);
      if (controller.signal.aborted) {
        return;
      }

      setPlateData(data);
      setPlateStatus('success');
    } catch (error: unknown) {
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === 'AbortError')
      ) {
        return;
      }

      const detail =
        error instanceof Error && error.message.trim() !== ''
          ? error.message
          : 'USGS 판 경계 자료를 불러오지 못했습니다.';
      setPlateData(null);
      setPlateErrorMessage(detail);
      setPlateStatus('error');
    } finally {
      if (plateAbortRef.current === controller) {
        plateAbortRef.current = null;
      }
      plateFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    activePeriodRef.current = DEFAULT_PERIOD;
    void loadPeriodFeed(DEFAULT_PERIOD, { forceRefresh: false });

    return () => {
      requestIdRef.current += 1;
      inFlightPeriodRef.current = null;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      if (plateAbortRef.current) {
        plateAbortRef.current.abort();
        plateAbortRef.current = null;
      }
      plateFetchingRef.current = false;
    };
  }, [loadPeriodFeed]);

  const handlePeriodChange = (nextPeriod: PeriodKey) => {
    activePeriodRef.current = nextPeriod;
    setPeriod(nextPeriod);
    void loadPeriodFeed(nextPeriod, { forceRefresh: false });
  };

  const handleRefresh = () => {
    void loadPeriodFeed(period, { forceRefresh: true });
  };

  const handleResetFilters = () => {
    setMinMagnitude(DEFAULT_MIN_MAGNITUDE);
    setDepthFilter(DEFAULT_DEPTH_FILTER);
    if (period !== DEFAULT_PERIOD) {
      handlePeriodChange(DEFAULT_PERIOD);
    }
  };

  const handleTogglePlateBoundaries = () => {
    setShowPlateBoundaries((prev) => {
      const next = !prev;
      if (next && plateData === null && plateStatus !== 'loading') {
        void loadPlateBoundaries();
      }
      return next;
    });
  };

  const handleToggleBoundaryCategory = (category: BoundaryCategoryKey) => {
    setVisibleBoundaryCategories((prev) => ({
      ...prev,
      [category]: !prev[category],
    }));
  };

  const handleRetryPlateBoundaries = () => {
    void loadPlateBoundaries();
  };

  const periodOption = getPeriodOption(period);
  const depthLabel = getDepthFilterLabel(depthFilter);
  const isLoading = status === 'loading';

  const filteredEarthquakes = useMemo(() => {
    if (!feedData) {
      return [];
    }
    return filterEarthquakes(feedData.earthquakes, minMagnitude, depthFilter);
  }, [feedData, minMagnitude, depthFilter]);

  useEffect(() => {
    if (
      selectedEarthquakeId &&
      !filteredEarthquakes.some((item) => item.id === selectedEarthquakeId)
    ) {
      setSelectedEarthquakeId(null);
      setFocusRequest(null);
    }
  }, [filteredEarthquakes, selectedEarthquakeId]);

  const handleSelectEarthquakeFromList = useCallback((item: EarthquakeItem) => {
    setSelectedEarthquakeId(item.id);
    setFocusRequest((prev) => ({
      id: item.id,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    setMobileTab('map');
  }, []);

  const handleSelectMarker = useCallback((id: string) => {
    setSelectedEarthquakeId(id);
  }, []);

  const maxValidMagnitude = useMemo(
    () => getMaxValidMagnitude(filteredEarthquakes),
    [filteredEarthquakes],
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-slate-600">
              <span>중학교 과학 수업</span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="font-semibold text-sky-700">
                USGS {periodOption.label} · 규모 2.5 이상 자료
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900 text-balance sm:text-3xl lg:text-4xl">
              지구는 지금 어디서 흔들릴까?
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              선택한 기간 동안 관측된 규모 2.5 이상 지진 자료와 판 경계 참고 모델을
              함께 살펴보는 수업용 지도입니다. 원과 경계선을 누르면 세부 정보를
              확인할 수 있습니다.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isLoading}
            className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-lg border border-sky-600 bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-sky-700 hover:border-sky-700 disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
          >
            {isLoading ? (
              <Loader2
                className="h-4 w-4 shrink-0 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
            ) : (
              <RefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{isLoading ? '불러오는 중...' : '데이터 새로고침'}</span>
          </button>
        </header>

        <FilterControls
          period={period}
          minMagnitude={minMagnitude}
          depthFilter={depthFilter}
          status={status}
          matchingCount={filteredEarthquakes.length}
          onPeriodChange={handlePeriodChange}
          onMinMagnitudeChange={setMinMagnitude}
          onDepthFilterChange={setDepthFilter}
          onResetFilters={handleResetFilters}
          showPlateBoundaries={showPlateBoundaries}
          plateStatus={plateStatus}
          plateErrorMessage={plateErrorMessage}
          plateTotalCount={plateData?.totalCount ?? 0}
          visibleBoundaryCategories={visibleBoundaryCategories}
          onTogglePlateBoundaries={handleTogglePlateBoundaries}
          onToggleBoundaryCategory={handleToggleBoundaryCategory}
          onRetryPlateBoundaries={handleRetryPlateBoundaries}
        />

        <EarthquakeSummary earthquakes={filteredEarthquakes} status={status} />

        <div
          role="tablist"
          aria-label="모바일 지도 및 목록 전환"
          className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'map'}
            onClick={() => setMobileTab('map')}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 cursor-pointer ${
              mobileTab === 'map'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>지도 보기</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'list'}
            onClick={() => setMobileTab('list')}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 cursor-pointer tabular-nums ${
              mobileTab === 'list'
                ? 'bg-white text-sky-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              지진 목록{' '}
              {status === 'success' || status === 'empty'
                ? `(${filteredEarthquakes.length})`
                : ''}
            </span>
          </button>
        </div>

        <div
          className={`${
            mobileTab === 'map' ? 'grid' : 'hidden lg:grid'
          } grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-stretch`}
        >
          <WorldMap
            earthquakes={filteredEarthquakes}
            status={status}
            plateData={plateData}
            showPlateBoundaries={showPlateBoundaries}
            visibleBoundaryCategories={visibleBoundaryCategories}
            focusRequest={focusRequest}
            isMapVisible={mobileTab === 'map'}
            onSelectMarker={handleSelectMarker}
          />
          <MapLegend earthquakes={filteredEarthquakes} status={status} />
        </div>

        <div className={mobileTab === 'list' ? 'block' : 'hidden lg:block'}>
          <EarthquakeList
            earthquakes={filteredEarthquakes}
            status={status}
            selectedId={selectedEarthquakeId}
            onSelectEarthquake={handleSelectEarthquakeFromList}
          />
        </div>

        <ClassroomInquiryPanel />

        <section
          aria-label="지진 및 판 경계 데이터 상태"
          aria-live="polite"
          className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5 sm:py-5"
        >
          <div className="flex flex-col gap-4">
            {status === 'loading' && (
              <div className="flex items-start gap-3">
                <Loader2
                  className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-sky-600 motion-reduce:animate-none"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    지진 데이터 상태: 불러오는 중
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-600">
                    USGS에서 {periodOption.label} · 규모 2.5 이상 지진 GeoJSON
                    데이터를 가져오고 있습니다.
                  </p>
                </div>
              </div>
            )}

            {status === 'success' && filteredEarthquakes.length > 0 && (
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    지진 데이터 상태: USGS 연결 완료
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {periodOption.label} 자료({feedData?.earthquakes.length ?? 0}건)
                    중 현재 조건({`규모 ${minMagnitude.toFixed(1)} 이상 · 깊이 ${depthLabel}`})에
                    맞는 지진 {filteredEarthquakes.length}건을 지도에 표시했습니다.
                  </p>
                </div>
              </div>
            )}

            {(status === 'empty' ||
              (status === 'success' && filteredEarthquakes.length === 0)) && (
              <div className="flex items-start gap-3">
                <CircleSlash
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-1">
                  <h2 className="text-sm font-semibold text-slate-900">
                    지진 데이터 상태: 조건에 맞는 지진 0건
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-700">
                    현재 조건에 맞는 지진이 없습니다. 기간을 늘리거나 최소 규모를 낮춰
                    보세요.
                  </p>
                </div>
              </div>
            )}

            {status === 'error' && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <AlertTriangle
                    className="mt-0.5 h-5 w-5 shrink-0 text-red-600"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-1">
                    <h2 className="text-sm font-semibold text-red-700">
                      지진 데이터 상태: 네트워크 또는 응답 오류
                    </h2>
                    <p className="text-sm leading-relaxed text-slate-700">
                      {errorMessage} 오류 발생 시 가상 지진 데이터는 표시하지 않으며,
                      0건으로 처리하지 않습니다.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRefresh}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-800 transition-colors hover:border-sky-400 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>다시 시도</span>
                </button>
              </div>
            )}

            <div className="flex flex-col gap-2 border-t border-slate-200 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5 text-xs sm:text-sm">
                <Layers className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                <div>
                  <span className="font-semibold text-slate-800">판 경계 레이어 상태: </span>
                  {plateStatus === 'idle' && (
                    <span className="text-slate-600">
                      끄기 상태 (처음 켤 때 USGS 자료를 불러옵니다)
                    </span>
                  )}
                  {plateStatus === 'loading' && (
                    <span className="text-sky-700">
                      USGS 판 경계 GeoJSON 자료를 불러오고 있습니다...
                    </span>
                  )}
                  {plateStatus === 'success' && (
                    <span className="text-slate-700 tabular-nums">
                      준비 완료 · {plateData?.totalCount ?? 0}개 경계 선분 보관 중 (
                      {showPlateBoundaries ? '지도에 표시 중' : '숨김 상태'})
                    </span>
                  )}
                  {plateStatus === 'error' && (
                    <span className="text-red-700">
                      불러오기 실패 ({plateErrorMessage ?? '요청 오류'}). 지진 지도와 필터는
                      계속 사용할 수 있습니다.
                    </span>
                  )}
                </div>
              </div>

              {plateStatus === 'error' && (
                <button
                  type="button"
                  onClick={handleRetryPlateBoundaries}
                  className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap shrink-0 cursor-pointer sm:self-auto"
                >
                  <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>판 경계 다시 불러오기</span>
                </button>
              )}
            </div>

            <dl className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-5 sm:text-sm">
              <div className="flex flex-col gap-1">
                <dt className="text-slate-500">조건에 맞는 지진 (전체)</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {status === 'loading'
                    ? '불러오는 중'
                    : status === 'error'
                      ? '확인 불가'
                      : `${filteredEarthquakes.length}건`}
                </dd>
              </div>

              <div className="flex flex-col gap-1">
                <dt className="text-slate-500">유효 규모의 최댓값</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {status === 'loading'
                    ? '계산 중'
                    : status === 'error'
                      ? '확인 불가'
                      : maxValidMagnitude !== null
                        ? maxValidMagnitude.toFixed(1)
                        : '해당 없음'}
                </dd>
              </div>

              <div className="flex flex-col gap-1">
                <dt className="text-slate-500">유효하지 않은 좌표로 제외</dt>
                <dd className="font-semibold text-slate-900 tabular-nums">
                  {status === 'loading'
                    ? '확인 중'
                    : status === 'error'
                      ? '확인 불가'
                      : `${feedData?.excludedCount ?? 0}건`}
                </dd>
              </div>

              <div className="flex flex-col gap-1">
                <dt className="text-slate-500">USGS 지진 데이터 생성 시각</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {feedData && feedData.generatedAtMs !== null
                    ? formatKstDateTime(feedData.generatedAtMs)
                    : status === 'loading'
                      ? '확인 중'
                      : status === 'error'
                        ? '확인 불가'
                        : '정보 없음'}
                </dd>
              </div>

              <div className="flex flex-col gap-1">
                <dt className="text-slate-500">앱에서 마지막으로 받은 시각</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {feedData
                    ? formatKstDateTime(feedData.fetchedAtMs)
                    : status === 'loading'
                      ? '수신 중'
                      : '받지 못함'}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        <footer className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-4 py-4 text-xs leading-relaxed text-slate-600 sm:px-5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-800">자료 출처</span>
            <span>
              지진 자료:{' '}
              <a
                href="https://earthquake.usgs.gov/earthquakes/feed/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-sky-700 underline hover:text-sky-800"
              >
                <span>USGS Earthquake Hazards Program</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              판 경계 자료:{' '}
              <a
                href={PLATE_BOUNDARIES_SERVICE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-sky-700 underline hover:text-sky-800"
              >
                <span>USGS Tectonic Plate Boundaries</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>{' '}
              (원자료: Peter Bird, 2003)
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span>
              배경 지도:{' '}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-sky-700 underline hover:text-sky-800"
              >
                © OpenStreetMap contributors
              </a>
            </span>
          </div>

          <p className="text-slate-700">
            판 경계는 참고 모델입니다. 지진은 판 내부에서도 발생할 수 있으며, 이
            지도는 미래 지진을 예측하지 않습니다.
          </p>
        </footer>
      </main>
    </div>
  );
}
