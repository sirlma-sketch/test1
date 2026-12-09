# 지구는 지금 어디서 흔들릴까?

중학교 과학 수업에서 최근 지진의 분포(규모·깊이)와 판 경계 참고 모델을 세계지도 위에서 함께 살펴보기 위한 정적 웹 애플리케이션입니다.

## 앱 목적

- 최근 24시간·최근 7일·최근 30일 동안 관측된 규모 2.5 이상 지진의 공간적 분포를 확인합니다.
- 규모(원 크기)와 발생 깊이(색상 및 구간 텍스트)를 비교하고, 수렴·발산·보존·기타 판 경계 참고 모델과 지진 분포의 관계를 탐구합니다.
- ‘수업에서 탐구하기’ 패널의 관찰 → 예상 → 비교 → 설명 활동을 통해 자료의 특징과 한계를 함께 학습합니다.

## 데이터 출처

- **지진 자료**: [USGS Earthquake Hazards Program](https://earthquake.usgs.gov/earthquakes/feed/) 공개 GeoJSON 피드 (`2.5_day`, `2.5_week`, `2.5_month`)를 브라우저에서 직접 요청합니다.
- **판 경계 자료**: [USGS Tectonic Plate Boundaries](https://earthquake.usgs.gov/arcgis/rest/services/eq/map_plateboundaries/MapServer) 공개 GeoJSON 서비스 (원자료: Peter Bird, 2003).
- **배경 지도**: [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 타일.

## 로컬 실행 및 빌드 명령

별도의 백엔드 서버, 데이터베이스, 생성형 AI SDK, API 키 없이 정적 파일로 빌드·실행됩니다.

```bash
npm install
npm run dev      # 로컬 개발 서버 실행 (포트 3000)
npm run lint     # TypeScript 타입 검사
npm run build    # dist/ 폴더에 정적 배포 파일 생성
```

## Netlify 배포 설정

저장소 루트의 `netlify.toml`에 다음 설정이 포함되어 있습니다.

- **Build command**: `npm run build`
- **Publish directory**: `dist`
- **환경 변수**: 별도 환경 변수나 `.env` 파일 설정이 필요하지 않습니다.

## 자료의 한계

- 이 앱은 최근 24시간·7일·30일의 규모 2.5 이상 자료를 보여 주며, 전 세계 모든 지진을 빠짐없이 나타내거나 미래 지진 발생 여부·위치를 예측하지 않습니다.
- 짧은 기간의 사건 분포만으로 특정 지역의 안전도를 판단할 수 없습니다.
- 판 경계 레이어는 참고 모델이며, 지진은 판 내부에서도 발생할 수 있습니다.
- 지도 위 지진 원의 반지름은 화면상 시각적 비교를 위한 제한된 식을 사용한 것이며, 실제 지진 에너지 비율이나 피해 반경을 뜻하지 않습니다.
- 원자료의 음수(-) 깊이는 0으로 바꾸지 않고 유지하며, 기준면(해수면 등)이나 깊이 추정값과 관련될 수 있습니다.
