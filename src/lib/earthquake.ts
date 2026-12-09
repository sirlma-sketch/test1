export type PeriodKey = 'day' | 'week' | 'month';

export type DepthFilterKey = 'all' | 'shallow' | 'intermediate' | 'deep' | 'unknown';

export interface PeriodOption {
  key: PeriodKey;
  label: string;
  url: string;
}

export const PERIOD_OPTIONS: PeriodOption[] = [
  {
    key: 'day',
    label: '최근 24시간',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',
  },
  {
    key: 'week',
    label: '최근 7일',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_week.geojson',
  },
  {
    key: 'month',
    label: '최근 30일',
    url: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_month.geojson',
  },
];

export const DEFAULT_PERIOD: PeriodKey = 'week';
export const DEFAULT_MIN_MAGNITUDE = 2.5;
export const DEFAULT_DEPTH_FILTER: DepthFilterKey = 'all';

export const MIN_MAGNITUDE_OPTIONS: number[] = [
  2.5, 3.0, 3.5, 4.0, 4.5, 5.0, 5.5, 6.0, 6.5, 7.0,
];

export const DEPTH_FILTER_OPTIONS: { key: DepthFilterKey; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'shallow', label: '70km 미만' },
  { key: 'intermediate', label: '70~300km 미만' },
  { key: 'deep', label: '300km 이상' },
  { key: 'unknown', label: '정보 없음' },
];

export const FEED_CACHE_TTL_MS = 5 * 60 * 1000;

export function getPeriodOption(period: PeriodKey): PeriodOption {
  return (
    PERIOD_OPTIONS.find((option) => option.key === period) ?? PERIOD_OPTIONS[1]
  );
}

export function getDepthFilterLabel(depthFilter: DepthFilterKey): string {
  return (
    DEPTH_FILTER_OPTIONS.find((option) => option.key === depthFilter)?.label ??
    '전체'
  );
}

export interface EarthquakeItem {
  id: string;
  latitude: number;
  longitude: number;
  depthKm: number | null;
  magnitude: number | null;
  magType: string | null;
  place: string | null;
  timeMs: number | null;
  usgsUrl: string | null;
}

export interface EarthquakeFeedData {
  earthquakes: EarthquakeItem[];
  excludedCount: number;
  generatedAtMs: number | null;
  fetchedAtMs: number;
}

export type FeedStatus = 'loading' | 'success' | 'empty' | 'error';

export type DepthCategoryKey = 'shallow' | 'intermediate' | 'deep' | 'unknown';

export interface DepthStyleInfo {
  key: DepthCategoryKey;
  label: string;
  colorLabel: string;
  fillColor: string;
  strokeColor: string;
  swatchClass: string;
}

const kstFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function formatKstDateTime(timestampMs: number | null): string {
  if (!isFiniteNumber(timestampMs)) {
    return '시각 정보 없음';
  }
  return `${kstFormatter.format(new Date(timestampMs))} (한국시간 KST)`;
}

export function getSafeUsgsUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return null;
    }
    const hostname = parsed.hostname.toLowerCase();
    if (hostname !== 'earthquake.usgs.gov' && !hostname.endsWith('.usgs.gov')) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getMagnitudeRadius(magnitude: number | null): number {
  if (!isFiniteNumber(magnitude)) {
    return 4;
  }
  return Math.max(4, Math.min(22, 4 + (magnitude - 2.5) * 3));
}

export function getDepthStyle(depthKm: number | null): DepthStyleInfo {
  if (!isFiniteNumber(depthKm)) {
    return {
      key: 'unknown',
      label: '깊이 정보 없음',
      colorLabel: '회색',
      fillColor: '#64748b',
      strokeColor: '#334155',
      swatchClass: 'bg-slate-500 border-slate-700',
    };
  }
  if (depthKm < 70) {
    return {
      key: 'shallow',
      label: '70km 미만',
      colorLabel: '주황색',
      fillColor: '#f97316',
      strokeColor: '#c2410c',
      swatchClass: 'bg-orange-500 border-orange-700',
    };
  }
  if (depthKm < 300) {
    return {
      key: 'intermediate',
      label: '70km 이상 300km 미만',
      colorLabel: '파란색',
      fillColor: '#2563eb',
      strokeColor: '#1d4ed8',
      swatchClass: 'bg-blue-600 border-blue-800',
    };
  }
  return {
    key: 'deep',
    label: '300km 이상',
    colorLabel: '보라색',
    fillColor: '#9333ea',
    strokeColor: '#7e22ce',
    swatchClass: 'bg-purple-600 border-purple-800',
  };
}

export const DEPTH_LEGEND_ITEMS: DepthStyleInfo[] = [
  getDepthStyle(10),
  getDepthStyle(100),
  getDepthStyle(350),
  getDepthStyle(null),
];

export function filterEarthquakes(
  earthquakes: EarthquakeItem[],
  minMagnitude: number,
  depthFilter: DepthFilterKey,
): EarthquakeItem[] {
  return earthquakes.filter((item) => {
    // Feed baseline is 2.5+. Include null-magnitude items only at baseline 2.5;
    // when user raises minMagnitude above 2.5, require a valid numeric magnitude >= minMagnitude.
    if (minMagnitude > DEFAULT_MIN_MAGNITUDE) {
      if (!isFiniteNumber(item.magnitude) || item.magnitude < minMagnitude) {
        return false;
      }
    } else if (isFiniteNumber(item.magnitude) && item.magnitude < minMagnitude) {
      return false;
    }

    if (depthFilter === 'all') {
      return true;
    }

    const depthKey = getDepthStyle(item.depthKm).key;
    return depthKey === depthFilter;
  });
}

export function getMaxValidMagnitude(
  earthquakes: EarthquakeItem[],
): number | null {
  let maxMagnitude: number | null = null;
  for (const item of earthquakes) {
    if (isFiniteNumber(item.magnitude)) {
      if (maxMagnitude === null || item.magnitude > maxMagnitude) {
        maxMagnitude = item.magnitude;
      }
    }
  }
  return maxMagnitude;
}

export function parseUsgsGeoJson(
  rawData: unknown,
  fetchedAtMs: number,
): EarthquakeFeedData {
  if (!rawData || typeof rawData !== 'object') {
    throw new Error('올바른 GeoJSON 응답 형식이 아닙니다.');
  }

  const record = rawData as Record<string, unknown>;
  if (record.type !== 'FeatureCollection' || !Array.isArray(record.features)) {
    throw new Error('GeoJSON FeatureCollection 형식이 아닙니다.');
  }

  const metadata =
    record.metadata && typeof record.metadata === 'object'
      ? (record.metadata as Record<string, unknown>)
      : null;

  const generatedAtMs =
    metadata && isFiniteNumber(metadata.generated) ? metadata.generated : null;

  const earthquakes: EarthquakeItem[] = [];
  let excludedCount = 0;

  record.features.forEach((rawFeature, index) => {
    if (!rawFeature || typeof rawFeature !== 'object') {
      return;
    }

    const feature = rawFeature as Record<string, unknown>;
    const properties =
      feature.properties && typeof feature.properties === 'object'
        ? (feature.properties as Record<string, unknown>)
        : null;

    if (!properties || properties.type !== 'earthquake') {
      return;
    }

    const geometry =
      feature.geometry && typeof feature.geometry === 'object'
        ? (feature.geometry as Record<string, unknown>)
        : null;

    const coords =
      geometry && geometry.type === 'Point' && Array.isArray(geometry.coordinates)
        ? geometry.coordinates
        : null;

    if (!coords || coords.length < 2) {
      excludedCount += 1;
      return;
    }

    // GeoJSON coordinates are ordered as [longitude, latitude, depth].
    const rawLongitude = coords[0];
    const rawLatitude = coords[1];
    const rawDepth = coords.length >= 3 ? coords[2] : null;

    if (
      !isFiniteNumber(rawLongitude) ||
      !isFiniteNumber(rawLatitude) ||
      rawLongitude < -180 ||
      rawLongitude > 180 ||
      rawLatitude < -90 ||
      rawLatitude > 90
    ) {
      excludedCount += 1;
      return;
    }

    const depthKm = isFiniteNumber(rawDepth) ? rawDepth : null;
    const magnitude = isFiniteNumber(properties.mag) ? properties.mag : null;
    const magType =
      typeof properties.magType === 'string' && properties.magType.trim() !== ''
        ? properties.magType.trim()
        : null;
    const place =
      typeof properties.place === 'string' && properties.place.trim() !== ''
        ? properties.place.trim()
        : null;
    const timeMs = isFiniteNumber(properties.time) ? properties.time : null;
    const usgsUrl = getSafeUsgsUrl(properties.url);
    const id =
      typeof feature.id === 'string' && feature.id.trim() !== ''
        ? feature.id.trim()
        : `earthquake-${index}`;

    earthquakes.push({
      id,
      latitude: rawLatitude,
      longitude: rawLongitude,
      depthKm,
      magnitude,
      magType,
      place,
      timeMs,
      usgsUrl,
    });
  });

  return {
    earthquakes,
    excludedCount,
    generatedAtMs,
    fetchedAtMs,
  };
}
