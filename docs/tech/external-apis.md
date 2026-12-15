# 외부 데이터 API

> 다루는 것: 하늘 연출에 쓰는 데이터 출처, 시기, 수집 방식
> 관련: [../concept/world.md](../concept/world.md), [architecture.md](architecture.md)

계산은 클라이언트 라이브러리로, 외부 API는 서버가 주기적으로 받아 캐시하고 클라이언트에는 서버 데이터만 줌(레이트 리밋, HTTP 전용 API 대응). 지금은 웹 서버의 Next 라우트(`/api/*`)가 캐시함(ISS TLE `/api/iss`, 2시간).

| 데이터 | 출처 | 게임 내 표현 | 시기 |
| --- | --- | --- | --- |
| 태양·지구·행성 위치 | astronomy-engine(클라이언트) | 하늘, 지구 위상, 낮밤 | MVP |
| ISS 위치 | CelesTrak 궤도 데이터 + satellite.js | ISS 실시간 위치 | MVP |
| 우주에 있는 사람 수 | Open Notify | 허브 현황판 | MVP |
| 오늘의 천문 사진 | NASA APOD | 허브 스크린 | 2차 |
| 로켓 발사 일정 | Launch Library 2(익명 시간당 15회) | 발사 카운트다운 | 2차 |
| 우주 뉴스 | Spaceflight News API | 무전 뉴스 | 2차 |
| 우주 날씨 | NOAA SWPC, NASA DONKI | 오로라·태양풍 연출 | 2차 |
| 인공위성 | CelesTrak + satellite.js | 스타링크 행렬 등 | 2차 |
| 달 궤도 탐사선 | NASA JPL Horizons | 다누리 | 2차 |
| 지구 실사 | NASA EPIC, GIBS | 그날 구름이 보이는 지구 | 2차 |
| 근접 소행성 | NASA NeoWs | 하늘 표시 | 3차 |

- 위성은 인스턴싱으로 그리고 몇 초마다 갱신 후 보간
- 각 API의 이용 조건과 출처 표기를 크레딧 페이지에 모음. NASA 로고는 쓰지 않음
- NASA 화성 로버 사진 API는 아카이브됨(화성 채널은 미리 받아둠)

## 출처 표기

크레딧 페이지가 생기면 이 목록을 그대로 옮김.

| 자료 | 출처 | 조건 |
| --- | --- | --- |
| 지구 낮·밤 텍스처 `public/sky/earth_*.jpg` | Solar System Scope (NASA 자료 기반) | CC BY 4.0 |
