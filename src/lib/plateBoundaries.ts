import type { Feature, FeatureCollection, Geometry, LineString, MultiLineString, Position } from 'geojson';
import { isFiniteNumber } from './earthquake';

export const PLATE_BOUNDARIES_QUERY_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer/1/query?where=1%3D1&outFields=NAME%2CLABEL&outSR=4326&f=geojson';

export const PLATE_BOUNDARIES_LAYER_INFO_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer/1?f=json';

export const PLATE_BOUNDARIES_SERVICE_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer';

export const PLATE_BOUNDARIES_BASE_QUERY_URL =
  'https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer/1/query';

export type BoundaryCategoryKey =
  | 'convergent'
  | 'divergent'
  | 'transform'
  | 'other';

export type PlateBoundaryStatus = 'idle' | 'loading' | 'success' | 'error';

export interface BoundaryStyleSpec {
  key: BoundaryCategoryKey;
  labelKo: string;
  lineDescriptionKo: string;
  color: string;
  weight: number;
  opacity: number;
  dashArray?: string;
}

export const BOUNDARY_STYLES: Record<BoundaryCategoryKey, BoundaryStyleSpec> = {
  convergent: {
    key: 'convergent',
    labelKo: '수렴 경계',
    lineDescriptionKo: '짙은 붉은 실선',
    color: '#991b1b',
    weight: 2.2,
    opacity: 0.88,
  },
  divergent: {
    key: 'divergent',
    labelKo: '발산 경계',
    lineDescriptionKo: '짙은 청록색 긴 점선',
    color: '#0f766e',
    weight: 2.2,
    opacity: 0.88,
    dashArray: '10 6',
  },
  transform: {
    key: 'transform',
    labelKo: '보존 경계',
    lineDescriptionKo: '짙은 회색 짧은 점선',
    color: '#334155',
    weight: 2.0,
    opacity: 0.88,
    dashArray: '3 5',
  },
  other: {
    key: 'other',
    labelKo: '기타·미분류 경계',
    lineDescriptionKo: '옅은 회색 점선',
    color: '#94a3b8',
    weight: 1.8,
    opacity: 0.9,
    dashArray: '4 4',
  },
};

export const BOUNDARY_CATEGORY_ORDER: BoundaryCategoryKey[] = [
  'convergent',
  'divergent',
  'transform',
  'other',
];

export interface PlateBoundaryProperties {
  name: string | null;
  rawLabel: string | null;
  category: BoundaryCategoryKey;
  labelKo: string;
}

export type PlateBoundaryFeature = Feature<
  LineString | MultiLineString,
  PlateBoundaryProperties
>;

export interface PlateBoundariesData {
  featuresByCategory: Record<BoundaryCategoryKey, PlateBoundaryFeature[]>;
  totalCount: number;
  fetchedAtMs: number;
}

export function classifyBoundaryLabel(rawLabel: unknown): BoundaryStyleSpec {
  if (typeof rawLabel !== 'string') {
    return BOUNDARY_STYLES.other;
  }
  const normalized = rawLabel.trim().toLowerCase();
  if (normalized === 'convergent boundary') {
    return BOUNDARY_STYLES.convergent;
  }
  if (normalized === 'divergent boundary') {
    return BOUNDARY_STYLES.divergent;
  }
  if (normalized === 'transform boundary') {
    return BOUNDARY_STYLES.transform;
  }
  return BOUNDARY_STYLES.other;
}

function isValidLonLat(pos: unknown): pos is [number, number] {
  if (!Array.isArray(pos) || pos.length < 2) {
    return false;
  }
  const lon = pos[0];
  const lat = pos[1];
  return (
    isFiniteNumber(lon) &&
    isFiniteNumber(lat) &&
    lon >= -180 &&
    lon <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

/**
 * Splits a single line coordinate sequence whenever consecutive points cross the antimeridian
 * (|Δlon| > 180) so Leaflet does not draw erroneous horizontal lines across the map.
 */
function splitLineAtAntimeridian(coords: unknown[]): Position[][] {
  const validPoints: [number, number][] = [];
  for (const pt of coords) {
    if (isValidLonLat(pt)) {
      validPoints.push([pt[0], pt[1]]);
    }
  }

  if (validPoints.length < 2) {
    return [];
  }

  const lines: Position[][] = [];
  let currentLine: Position[] = [validPoints[0]];

  for (let i = 1; i < validPoints.length; i += 1) {
    const [prevLon, prevLat] = validPoints[i - 1];
    const [lon, lat] = validPoints[i];
    const diff = lon - prevLon;

    if (Math.abs(diff) > 180) {
      if (diff < -180) {
        const unwrappedLon = lon + 360;
        const denom = unwrappedLon - prevLon;
        if (Math.abs(denom) > 1e-9) {
          const t = (180 - prevLon) / denom;
          const crossLat = prevLat + t * (lat - prevLat);
          currentLine.push([180, crossLat]);
          if (currentLine.length >= 2) {
            lines.push(currentLine);
          }
          currentLine = [
            [-180, crossLat],
            [lon, lat],
          ];
        } else {
          if (currentLine.length >= 2) {
            lines.push(currentLine);
          }
          currentLine = [[lon, lat]];
        }
      } else {
        const unwrappedLon = lon - 360;
        const denom = unwrappedLon - prevLon;
        if (Math.abs(denom) > 1e-9) {
          const t = (-180 - prevLon) / denom;
          const crossLat = prevLat + t * (lat - prevLat);
          currentLine.push([-180, crossLat]);
          if (currentLine.length >= 2) {
            lines.push(currentLine);
          }
          currentLine = [
            [180, crossLat],
            [lon, lat],
          ];
        } else {
          if (currentLine.length >= 2) {
            lines.push(currentLine);
          }
          currentLine = [[lon, lat]];
        }
      }
    } else {
      currentLine.push([lon, lat]);
    }
  }

  if (currentLine.length >= 2) {
    lines.push(currentLine);
  }

  return lines;
}

function normalizeGeometry(
  rawGeometry: unknown,
): LineString | MultiLineString | null {
  if (!rawGeometry || typeof rawGeometry !== 'object') {
    return null;
  }

  const geom = rawGeometry as Partial<Geometry>;
  if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
    const splitParts = splitLineAtAntimeridian(geom.coordinates);
    if (splitParts.length === 0) {
      return null;
    }
    if (splitParts.length === 1) {
      return {
        type: 'LineString',
        coordinates: splitParts[0],
      };
    }
    return {
      type: 'MultiLineString',
      coordinates: splitParts,
    };
  }

  if (geom.type === 'MultiLineString' && Array.isArray(geom.coordinates)) {
    const allParts: Position[][] = [];
    for (const part of geom.coordinates) {
      if (Array.isArray(part)) {
        allParts.push(...splitLineAtAntimeridian(part));
      }
    }
    if (allParts.length === 0) {
      return null;
    }
    return {
      type: 'MultiLineString',
      coordinates: allParts,
    };
  }

  return null;
}

interface ParsedGeoJsonPage {
  features: Record<string, unknown>[];
  exceededTransferLimit: boolean;
}

function validateArcGisGeoJsonPage(raw: unknown): ParsedGeoJsonPage {
  if (!raw || typeof raw !== 'object') {
    throw new Error('판 경계 응답이 올바른 JSON 형식이 아닙니다.');
  }

  const record = raw as Record<string, unknown>;

  if ('error' in record && record.error && typeof record.error === 'object') {
    const errObj = record.error as Record<string, unknown>;
    const message =
      typeof errObj.message === 'string' && errObj.message.trim() !== ''
        ? errObj.message.trim()
        : 'ArcGIS 서비스가 오류를 반환했습니다.';
    throw new Error(message);
  }

  if (record.type !== 'FeatureCollection' || !Array.isArray(record.features)) {
    throw new Error('판 경계 응답이 GeoJSON FeatureCollection 형식이 아닙니다.');
  }

  if (record.crs && typeof record.crs === 'object') {
    const crs = record.crs as Record<string, unknown>;
    const props =
      crs.properties && typeof crs.properties === 'object'
        ? (crs.properties as Record<string, unknown>)
        : null;
    const crsName =
      props && typeof props.name === 'string' ? props.name.toUpperCase() : '';
    if (
      crsName !== '' &&
      !crsName.includes('4326') &&
      !crsName.includes('CRS84')
    ) {
      throw new Error(`지원하지 않는 좌표계(${crsName})가 반환되었습니다.`);
    }
  }

  const props =
    record.properties && typeof record.properties === 'object'
      ? (record.properties as Record<string, unknown>)
      : null;

  const exceededTransferLimit =
    record.exceededTransferLimit === true ||
    props?.exceededTransferLimit === true;

  const features = record.features.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object'),
  );

  return {
    features,
    exceededTransferLimit,
  };
}

interface LayerServiceMetadata {
  maxRecordCount: number | null;
  supportsPagination: boolean;
  objectIdFieldName: string;
}

async function fetchLayerMetadata(
  signal?: AbortSignal,
): Promise<LayerServiceMetadata> {
  const response = await fetch(PLATE_BOUNDARIES_LAYER_INFO_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`판 경계 메타데이터 조회 오류 (HTTP ${response.status})`);
  }

  const json = (await response.json()) as Record<string, unknown>;
  if ('error' in json && json.error) {
    throw new Error('판 경계 서비스 메타데이터에서 오류를 반환했습니다.');
  }

  const maxRecordCount = isFiniteNumber(json.maxRecordCount)
    ? json.maxRecordCount
    : null;
  const adv =
    json.advancedQueryCapabilities &&
    typeof json.advancedQueryCapabilities === 'object'
      ? (json.advancedQueryCapabilities as Record<string, unknown>)
      : null;
  const supportsPagination = adv?.supportsPagination === true;

  let objectIdFieldName =
    typeof json.objectIdField === 'string' && json.objectIdField.trim() !== ''
      ? json.objectIdField.trim()
      : 'OBJECTID';

  if (Array.isArray(json.fields)) {
    const oidField = json.fields.find(
      (field) =>
        field &&
        typeof field === 'object' &&
        (field as Record<string, unknown>).type === 'esriFieldTypeOID',
    ) as Record<string, unknown> | undefined;
    if (oidField && typeof oidField.name === 'string') {
      objectIdFieldName = oidField.name;
    }
  }

  return {
    maxRecordCount,
    supportsPagination,
    objectIdFieldName,
  };
}

async function fetchGeoJsonUrl(
  url: string,
  signal?: AbortSignal,
): Promise<ParsedGeoJsonPage> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/geo+json, application/json',
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`판 경계 조회 오류 (HTTP ${response.status})`);
  }

  const raw: unknown = await response.json();
  return validateArcGisGeoJsonPage(raw);
}

async function fetchRemainingByPagination(
  pageSize: number,
  objectIdFieldName: string,
  signal?: AbortSignal,
): Promise<Record<string, unknown>[]> {
  const collected: Record<string, unknown>[] = [];
  const maxPages = 25;

  for (let page = 0; page < maxPages; page += 1) {
    const offset = page * pageSize;
    const url = `${PLATE_BOUNDARIES_QUERY_URL}&orderByFields=${encodeURIComponent(objectIdFieldName)}&resultOffset=${offset}&resultRecordCount=${pageSize}`;
    const parsed = await fetchGeoJsonUrl(url, signal);
    collected.push(...parsed.features);

    if (!parsed.exceededTransferLimit && parsed.features.length < pageSize) {
      break;
    }
    if (parsed.features.length === 0) {
      break;
    }
  }

  return collected;
}

async function fetchRemainingByObjectIds(
  batchSize: number,
  signal?: AbortSignal,
): Promise<Record<string, unknown>[]> {
  const idsUrl = `${PLATE_BOUNDARIES_BASE_QUERY_URL}?where=1%3D1&returnIdsOnly=true&f=json`;
  const response = await fetch(idsUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    throw new Error(`판 경계 ID 목록 조회 오류 (HTTP ${response.status})`);
  }

  const raw = (await response.json()) as Record<string, unknown>;
  if ('error' in raw && raw.error) {
    throw new Error('판 경계 ID 목록 조회 중 서비스 오류가 발생했습니다.');
  }

  const objectIds = Array.isArray(raw.objectIds)
    ? raw.objectIds.filter((id): id is number => isFiniteNumber(id))
    : [];

  if (objectIds.length === 0) {
    return [];
  }

  const collected: Record<string, unknown>[] = [];
  const safeBatchSize = Math.max(100, Math.min(batchSize, 500));

  for (let i = 0; i < objectIds.length; i += safeBatchSize) {
    const batch = objectIds.slice(i, i + safeBatchSize);
    const url = `${PLATE_BOUNDARIES_BASE_QUERY_URL}?objectIds=${batch.join(',')}&outFields=NAME%2CLABEL&outSR=4326&f=geojson`;
    const parsed = await fetchGeoJsonUrl(url, signal);
    collected.push(...parsed.features);
  }

  return collected;
}

export async function fetchPlateBoundaries(
  signal?: AbortSignal,
): Promise<PlateBoundariesData> {
  const firstPage = await fetchGeoJsonUrl(PLATE_BOUNDARIES_QUERY_URL, signal);
  let rawFeatures = firstPage.features;

  const mayBeTruncated =
    firstPage.exceededTransferLimit || rawFeatures.length >= 500;

  if (mayBeTruncated) {
    try {
      const metadata = await fetchLayerMetadata(signal);
      const isTruncated =
        firstPage.exceededTransferLimit ||
        (metadata.maxRecordCount !== null &&
          rawFeatures.length >= metadata.maxRecordCount);

      if (isTruncated) {
        const pageSize = metadata.maxRecordCount ?? rawFeatures.length;
        if (metadata.supportsPagination && pageSize > 0) {
          rawFeatures = await fetchRemainingByPagination(
            pageSize,
            metadata.objectIdFieldName,
            signal,
          );
        } else {
          rawFeatures = await fetchRemainingByObjectIds(pageSize || 500, signal);
        }
      }
    } catch (metaError: unknown) {
      if (
        signal?.aborted ||
        (metaError instanceof DOMException && metaError.name === 'AbortError')
      ) {
        throw metaError;
      }
      if (firstPage.exceededTransferLimit) {
        throw new Error(
          '판 경계 자료가 응답 건수 제한으로 잘렸으나 추가 페이지 조회에 실패했습니다.',
        );
      }
    }
  }

  const featuresByCategory: Record<BoundaryCategoryKey, PlateBoundaryFeature[]> = {
    convergent: [],
    divergent: [],
    transform: [],
    other: [],
  };

  const seenIds = new Set<string>();
  let totalCount = 0;

  rawFeatures.forEach((rawFeature, index) => {
    const idValue = rawFeature.id;
    const featureKey =
      typeof idValue === 'string' || isFiniteNumber(idValue)
        ? String(idValue)
        : `idx-${index}`;

    if (typeof idValue === 'string' || isFiniteNumber(idValue)) {
      if (seenIds.has(featureKey)) {
        return;
      }
      seenIds.add(featureKey);
    }

    const geometry = normalizeGeometry(rawFeature.geometry);
    if (!geometry) {
      return;
    }

    const props =
      rawFeature.properties && typeof rawFeature.properties === 'object'
        ? (rawFeature.properties as Record<string, unknown>)
        : {};

    const name =
      typeof props.NAME === 'string' && props.NAME.trim() !== ''
        ? props.NAME.trim()
        : null;
    const rawLabel =
      typeof props.LABEL === 'string' && props.LABEL.trim() !== ''
        ? props.LABEL.trim()
        : null;

    const style = classifyBoundaryLabel(rawLabel);

    const normalizedFeature: PlateBoundaryFeature = {
      type: 'Feature',
      id: featureKey,
      geometry,
      properties: {
        name,
        rawLabel,
        category: style.key,
        labelKo: style.labelKo,
      },
    };

    featuresByCategory[style.key].push(normalizedFeature);
    totalCount += 1;
  });

  return {
    featuresByCategory,
    totalCount,
    fetchedAtMs: Date.now(),
  };
}

export function buildCategoryFeatureCollection(
  features: PlateBoundaryFeature[],
): FeatureCollection<LineString | MultiLineString, PlateBoundaryProperties> {
  return {
    type: 'FeatureCollection',
    features,
  };
}
