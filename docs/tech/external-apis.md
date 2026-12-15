# 외부 데이터 API

> 다루는 것: 하늘 연출에 쓰는 데이터 출처, 시기, 수집 방식
> 관련: [../concept/world.md](../concept/world.md), [architecture.md](architecture.md)

계산은 클라이언트 라이브러리로, 외부 API는 서버가 주기적으로 받아 캐시하고 클라이언트에는 서버 데이터만 줌(레이트 리밋, HTTP 전용 API 대응). 지금은 웹 서버의 Next 라우트(`/api/*`)가 캐시함(ISS TLE `/api/iss` 2시간, 그날 구름 지구 `/api/earth` 6시간, 위성 TLE `/api/satellites` 2시간).

| 데이터 | 출처 | 게임 내 표현 | 시기 |
| --- | --- | --- | --- |
| 태양·지구·행성 위치 | astronomy-engine(클라이언트) | 하늘, 지구 위상, 낮밤 | MVP |
| ISS 위치 | CelesTrak 궤도 데이터 + satellite.js | ISS 실시간 위치 | MVP |
| 우주에 있는 사람 수 | Open Notify | 허브 현황판 | MVP |
| 오늘의 천문 사진 | NASA APOD | 허브 스크린 | 2차 |
| 로켓 발사 일정 | Launch Library 2(익명 시간당 15회) | 발사 카운트다운 | 2차 |
| 우주 뉴스 | Spaceflight News API | 무전 뉴스 | 2차 |
| 우주 날씨 | NOAA SWPC, NASA DONKI | 오로라·태양풍 연출 | 2차 |
| 인공위성 | CelesTrak + satellite.js | 스타링크 짧은 행렬, 정지궤도 위성 | MVP 3 |
| 달 궤도 탐사선 | NASA JPL Horizons | 다누리 | 2차 |
| 지구 실사 | NASA GIBS(VIIRS NOAA-21 일일 합성) | 그날 구름이 보이는 지구 | MVP 3 |
| 근접 소행성 | NASA NeoWs | 하늘 표시 | 3차 |

- 위성은 인스턴싱으로 그리고 몇 초마다 갱신 후 보간
- 위성 표시 상한: 저궤도 24 + 정지궤도 12(저사양 8 + 4). 서버가 CelesTrak `starlink`에서 가장 늦은 발사 한 묶음(짧은 행렬)을, `geo`에서 경도가 고른 12개를 골라 보냄. 24 + 12개뿐이라 보간 없이 하늘 재계산 간격(0.5초 / 배속)마다 SGP4로 바로 구함. CelesTrak은 같은 묶음을 2시간 안에 다시 받으면 403으로 막으므로, 실패한 묶음은 15분 동안 다시 묻지 않음
- 지구 실사는 EPIC(L1에서 찍은 낮 쪽 원반 사진, 하루 수 장) 대신 GIBS 전 지구 지도를 씀. 구 텍스처에 바로 입히고 뒷면까지 덮음. 최신 유효 관측분: 하루를 다 채운 어제(UTC) 지도부터 최대 5일 전까지, 빈 이미지(약 3KB)는 건너뜀. 관측 날짜는 `x-observed` 헤더로 주고 채널 박스에 표시. 실사에서 밝고 채도 낮은 곳만 구름으로 뽑아 지구 위 별도 구름층(반지름 1.006배)으로 그림(관측 빈칸·사막은 투명). 자료가 없거나 실패하면 구름층 없이 기본 지구
- 외부 API 요청은 10초 안에 답이 없으면 끊고 503을 줌. 실패한 요청(빈 이미지 포함)은 ISS, 위성 묶음, 지구 날짜별로 15분 동안 다시 묻지 않음 (`packages/shared/src/upstream.ts`)
- 각 API의 이용 조건과 출처 표기를 크레딧 페이지에 모음. NASA 로고는 쓰지 않음
- NASA 화성 로버 사진 API는 아카이브됨(화성 채널은 미리 받아둠)

## 출처 표기

크레딧 페이지가 생기면 이 목록을 그대로 옮김.

| 자료 | 출처 | 조건 |
| --- | --- | --- |
| 지구 낮·밤 텍스처 `public/sky/earth_*.jpg` | Solar System Scope (NASA 자료 기반) | CC BY 4.0 |
| 별 `public/sky/stars.bin` | Yale Bright Star Catalogue 5판(Hoffleit & Warren 1991, CDS V/50), `scripts/gen-stars.ts`로 변환 | 제한 없음, 출처 표기 |
| 그날 구름 `/api/earth` | NASA GIBS(ESDIS), VIIRS NOAA-21 실제 색 | 제한 없음, "NASA Global Imagery Browse Services (GIBS)" 표기 권장 |
