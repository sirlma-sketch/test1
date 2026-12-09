import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { RotateCcw } from 'lucide-react';
import {
  EarthquakeItem,
  FeedStatus,
  formatKstDateTime,
  getDepthStyle,
  getMagnitudeRadius,
} from '../lib/earthquake';
import {
  BOUNDARY_CATEGORY_ORDER,
  BOUNDARY_STYLES,
  BoundaryCategoryKey,
  PlateBoundariesData,
  PlateBoundaryProperties,
  buildCategoryFeatureCollection,
} from '../lib/plateBoundaries';

const INITIAL_CENTER: L.LatLngExpression = [20, 0];
const INITIAL_ZOOM = 2;
const MIN_ZOOM = 2;
const MAX_ZOOM = 18;
const ZOOM_SNAP = 1;

interface FocusRequest {
  id: string;
  nonce: number;
}

interface WorldMapProps {
  earthquakes: EarthquakeItem[];
  status: FeedStatus;
  plateData: PlateBoundariesData | null;
  showPlateBoundaries: boolean;
  visibleBoundaryCategories: Record<BoundaryCategoryKey, boolean>;
  focusRequest: FocusRequest | null;
  isMapVisible: boolean;
  onSelectMarker: (id: string) => void;
}

function createInfoRow(label: string, value: string): HTMLDivElement {
  const row = document.createElement('div');
  row.className = 'flex items-baseline justify-between gap-3 text-xs leading-relaxed';

  const dt = document.createElement('span');
  dt.className = 'shrink-0 font-medium text-slate-500';
  dt.textContent = label;

  const dd = document.createElement('span');
  dd.className = 'text-right font-medium text-slate-900 tabular-nums break-words';
  dd.textContent = value;

  row.appendChild(dt);
  row.appendChild(dd);
  return row;
}

function createEarthquakePopupElement(item: EarthquakeItem): HTMLDivElement {
  const depthStyle = getDepthStyle(item.depthKm);

  const root = document.createElement('div');
  root.className = 'flex min-w-[220px] max-w-[268px] flex-col gap-2.5 py-0.5 text-slate-900';

  const title = document.createElement('h3');
  title.className = 'text-sm font-semibold leading-snug text-slate-900 break-words';
  title.textContent = item.place ?? '위치 설명이 없습니다.';
  root.appendChild(title);

  const details = document.createElement('div');
  details.className = 'flex flex-col gap-1.5 border-y border-slate-200 py-2';

  const magnitudeText =
    item.magnitude !== null ? item.magnitude.toFixed(1) : '값 없음';
  details.appendChild(createInfoRow('규모', magnitudeText));

  if (item.magType !== null) {
    details.appendChild(createInfoRow('규모 종류', item.magType));
  }

  const depthText =
    item.depthKm !== null ? `${item.depthKm.toFixed(1)} km` : '값 없음';
  details.appendChild(createInfoRow('깊이', depthText));

  const depthCategoryRow = document.createElement('div');
  depthCategoryRow.className = 'flex items-center justify-between gap-3 text-xs leading-relaxed';

  const depthCategoryLabel = document.createElement('span');
  depthCategoryLabel.className = 'shrink-0 font-medium text-slate-500';
  depthCategoryLabel.textContent = '깊이 구간';

  const depthCategoryValue = document.createElement('span');
  depthCategoryValue.className = 'inline-flex items-center gap-1.5 text-right font-medium text-slate-900';

  const swatch = document.createElement('span');
  swatch.setAttribute('aria-hidden', 'true');
  swatch.className = `inline-block h-2.5 w-2.5 shrink-0 rounded-full border ${depthStyle.swatchClass}`;

  const categoryText = document.createElement('span');
  categoryText.textContent = `${depthStyle.label} (${depthStyle.colorLabel})`;

  depthCategoryValue.appendChild(swatch);
  depthCategoryValue.appendChild(categoryText);
  depthCategoryRow.appendChild(depthCategoryLabel);
  depthCategoryRow.appendChild(depthCategoryValue);
  details.appendChild(depthCategoryRow);

  const timeBlock = document.createElement('div');
  timeBlock.className = 'flex flex-col gap-0.5 pt-0.5 text-xs leading-relaxed';
  const timeLabel = document.createElement('span');
  timeLabel.className = 'font-medium text-slate-500';
  timeLabel.textContent = '발생 시각';
  const timeValue = document.createElement('span');
  timeValue.className = 'font-medium text-slate-900 tabular-nums';
  timeValue.textContent = formatKstDateTime(item.timeMs);
  timeBlock.appendChild(timeLabel);
  timeBlock.appendChild(timeValue);
  details.appendChild(timeBlock);

  root.appendChild(details);

  if (item.depthKm !== null && item.depthKm < 0) {
    const negativeNote = document.createElement('p');
    negativeNote.className = 'text-[11px] leading-snug text-slate-600';
    negativeNote.textContent =
      '원자료의 음수(-) 깊이는 기준면(해수면 등)이나 깊이 추정값과 관련될 수 있어 0으로 바꾸지 않고 표시합니다.';
    root.appendChild(negativeNote);
  }

  if (item.usgsUrl !== null) {
    const link = document.createElement('a');
    link.href = item.usgsUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.className =
      'usgs-detail-link inline-flex items-center justify-center rounded-md border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100 hover:text-sky-800';
    link.textContent = 'USGS 상세 페이지 보기';
    root.appendChild(link);
  } else {
    const noLink = document.createElement('p');
    noLink.className = 'text-xs text-slate-500';
    noLink.textContent = 'USGS 상세 페이지 링크가 제공되지 않았습니다.';
    root.appendChild(noLink);
  }

  return root;
}

function createBoundaryPopupElement(
  props: PlateBoundaryProperties | undefined,
): HTMLDivElement {
  const category = props?.category ?? 'other';
  const styleSpec = BOUNDARY_STYLES[category];

  const root = document.createElement('div');
  root.className = 'flex min-w-[200px] max-w-[252px] flex-col gap-2 py-0.5 text-slate-900';

  const kicker = document.createElement('p');
  kicker.className = 'text-[11px] font-medium text-slate-500';
  kicker.textContent = '판 경계 정보';
  root.appendChild(kicker);

  const title = document.createElement('h3');
  title.className = 'text-sm font-semibold leading-snug text-slate-900';
  title.textContent = styleSpec.labelKo;
  root.appendChild(title);

  const details = document.createElement('div');
  details.className = 'flex flex-col gap-1.5 border-t border-slate-200 pt-2';

  details.appendChild(createInfoRow('선 모양', styleSpec.lineDescriptionKo));

  if (props?.name) {
    details.appendChild(createInfoRow('경계 이름 (NAME)', props.name));
  } else {
    details.appendChild(createInfoRow('경계 이름 (NAME)', '제공된 이름 없음'));
  }

  root.appendChild(details);
  return root;
}

export default function WorldMap({
  earthquakes,
  status,
  plateData,
  showPlateBoundaries,
  visibleBoundaryCategories,
  focusRequest,
  isMapVisible,
  onSelectMarker,
}: WorldMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const earthquakesLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const itemsByIdRef = useRef<Map<string, EarthquakeItem>>(new Map());
  const onSelectMarkerRef = useRef(onSelectMarker);
  onSelectMarkerRef.current = onSelectMarker;
  const plateLayersRef = useRef<
    Partial<Record<BoundaryCategoryKey, L.GeoJSON>>
  >({});
  const builtPlateDataRef = useRef<PlateBoundariesData | null>(null);
  const [zoomLevel, setZoomLevel] = useState<number>(INITIAL_ZOOM);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || mapRef.current !== null) {
      return;
    }

    const map = L.map(container, {
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      zoomSnap: ZOOM_SNAP,
      zoomDelta: ZOOM_SNAP,
      scrollWheelZoom: true,
      dragging: true,
      touchZoom: true,
      doubleClickZoom: true,
      boxZoom: true,
      keyboard: true,
      zoomControl: true,
      attributionControl: true,
      worldCopyJump: true,
    });

    // Dedicated lower-zIndex pane so plate boundary lines stay beneath earthquake circles.
    map.createPane('plateBoundaries');

    mapRef.current = map;

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      minZoom: MIN_ZOOM,
      maxZoom: MAX_ZOOM,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    earthquakesLayerRef.current = layerGroup;

    const handleZoomEnd = () => {
      setZoomLevel(map.getZoom());
    };
    map.on('zoomend', handleZoomEnd);

    const handleWheelCapture = (event: WheelEvent) => {
      const snap = map.options.zoomSnap ?? ZOOM_SNAP;
      if (event.deltaY > 0 && map.getZoom() - snap < map.getMinZoom()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    container.addEventListener('wheel', handleWheelCapture, {
      capture: true,
      passive: false,
    });

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(container);

    return () => {
      resizeObserver.disconnect();
      container.removeEventListener('wheel', handleWheelCapture, {
        capture: true,
      });
      map.off('zoomend', handleZoomEnd);
      Object.values(plateLayersRef.current).forEach((layer) => {
        if (layer) {
          map.removeLayer(layer);
        }
      });
      plateLayersRef.current = {};
      builtPlateDataRef.current = null;
      markersByIdRef.current.clear();
      itemsByIdRef.current.clear();
      layerGroup.clearLayers();
      earthquakesLayerRef.current = null;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layerGroup = earthquakesLayerRef.current;
    if (!layerGroup) {
      return;
    }

    layerGroup.clearLayers();
    markersByIdRef.current.clear();
    itemsByIdRef.current.clear();

    // Draw larger circles first so smaller overlapping earthquakes stay clickable on top.
    const sorted = [...earthquakes].sort(
      (a, b) => getMagnitudeRadius(b.magnitude) - getMagnitudeRadius(a.magnitude),
    );

    sorted.forEach((item) => {
      const radius = getMagnitudeRadius(item.magnitude);
      const depthStyle = getDepthStyle(item.depthKm);

      // Directly pass [latitude, longitude] when creating Leaflet circle markers.
      const marker = L.circleMarker([item.latitude, item.longitude], {
        radius,
        color: depthStyle.strokeColor,
        weight: 1.5,
        fillColor: depthStyle.fillColor,
        fillOpacity: 0.72,
      });

      marker.bindPopup(() => createEarthquakePopupElement(item), {
        maxWidth: 280,
        autoPanPadding: [24, 24],
      });

      marker.on('click', () => {
        onSelectMarkerRef.current(item.id);
      });

      markersByIdRef.current.set(item.id, marker);
      itemsByIdRef.current.set(item.id, item);
      marker.addTo(layerGroup);
    });
  }, [earthquakes]);

  useEffect(() => {
    if (!isMapVisible) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      mapRef.current?.invalidateSize();
    });
    return () => cancelAnimationFrame(frame);
  }, [isMapVisible]);

  useEffect(() => {
    if (!focusRequest) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      const map = mapRef.current;
      const marker = markersByIdRef.current.get(focusRequest.id);
      const item = itemsByIdRef.current.get(focusRequest.id);
      if (!map || !marker || !item) {
        return;
      }

      map.invalidateSize();
      const targetZoom = Math.max(map.getZoom(), 5);
      map.setView([item.latitude, item.longitude], targetZoom, {
        animate: true,
      });
      marker.openPopup();

      const prefersReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      containerRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'nearest',
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [focusRequest]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    // Build and store Leaflet GeoJSON layers once per fetched plateData; reuse on toggles.
    if (plateData && builtPlateDataRef.current !== plateData) {
      Object.values(plateLayersRef.current).forEach((existingLayer) => {
        if (existingLayer && map.hasLayer(existingLayer)) {
          map.removeLayer(existingLayer);
        }
      });

      const nextLayers: Partial<Record<BoundaryCategoryKey, L.GeoJSON>> = {};

      BOUNDARY_CATEGORY_ORDER.forEach((categoryKey) => {
        const styleSpec = BOUNDARY_STYLES[categoryKey];
        const collection = buildCategoryFeatureCollection(
          plateData.featuresByCategory[categoryKey],
        );

        const geoJsonLayer = L.geoJSON(collection, {
          pane: 'plateBoundaries',
          style: () => ({
            color: styleSpec.color,
            weight: styleSpec.weight,
            opacity: styleSpec.opacity,
            dashArray: styleSpec.dashArray,
            lineCap: 'round',
            lineJoin: 'round',
          }),
          onEachFeature: (feature, layer) => {
            layer.bindPopup(
              () =>
                createBoundaryPopupElement(
                  feature.properties as PlateBoundaryProperties | undefined,
                ),
              {
                maxWidth: 260,
                autoPanPadding: [24, 24],
              },
            );
          },
        });

        nextLayers[categoryKey] = geoJsonLayer;
      });

      plateLayersRef.current = nextLayers;
      builtPlateDataRef.current = plateData;
    }

    BOUNDARY_CATEGORY_ORDER.forEach((categoryKey) => {
      const layer = plateLayersRef.current[categoryKey];
      if (!layer) {
        return;
      }
      const shouldShow =
        showPlateBoundaries && visibleBoundaryCategories[categoryKey];

      if (shouldShow) {
        if (!map.hasLayer(layer)) {
          map.addLayer(layer);
        }
      } else if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });
  }, [plateData, showPlateBoundaries, visibleBoundaryCategories]);

  const handleResetView = () => {
    mapRef.current?.setView(INITIAL_CENTER, INITIAL_ZOOM);
  };

  return (
    <section aria-label="지진 탐구 세계지도" className="w-full min-w-0">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-2.5 text-xs sm:text-sm text-slate-600">
            <span className="font-medium text-slate-800">세계지도</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="tabular-nums">
              확대 수준 {zoomLevel} / {MAX_ZOOM}
            </span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="tabular-nums text-slate-700">
              {status === 'loading'
                ? '지진 불러오는 중'
                : status === 'error'
                  ? '데이터 불러오기 실패'
                  : `조건에 맞는 지진 ${earthquakes.length}건`}
            </span>
          </div>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 transition-colors hover:border-sky-300 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>처음 위치로</span>
          </button>
        </div>

        <div
          ref={containerRef}
          className="h-[420px] w-full sm:h-[520px] lg:h-[600px]"
          aria-label="OpenStreetMap 기반 세계지도"
        />
      </div>
    </section>
  );
}
