# [MVP1-02] 달 지형

> 라벨: frontend · 선행: MVP1-01
> 읽을 문서: [../concept/world.md](../concept/world.md) (달 맵, 좌표 규칙), [../tech/assets.md](../tech/assets.md) (높이맵 파일)

## 목표

400 x 400m 달 지형을 높이맵에서 만들고, 캐릭터가 밟을 수 있는 높이를 구하는 함수를 제공함.

## 범위

**임시 높이맵 생성 스크립트** (실제 LRO 데이터를 고르기 전까지 개발용)

- `scripts/gen-placeholder-heightmap.ts` → `public/terrain/moon_heightmap.png` + `moon_heightmap.bin` + `moon_heightmap.json`
- 401 x 401 px, 1px = 1m, 16bit 회색조. json에 `{ sizeM: 400, minH, maxH }`. `.bin` 형식은 [assets.md](../tech/assets.md)
- 내용: 완만한 기복 + 작은 크레이터 여러 개 + [world.md](../concept/world.md)의 큰 크레이터(-115, -45, 지름 56m, 깊이 8m)와 능선(-80, 120, +10m)
- 평탄 구역: 기지 광장 반경 20m(0, 0), 클럽 반경 10m(70, 25), 착륙장 반경 6m(-12, -36)는 높이 0으로 평평하게
- 테두리: 중심에서 반지름 180~200m는 바깥으로 갈수록 높아지는 언덕(최대 +15m). 200m 밖 모서리는 +15m 유지

**지형 렌더링**

- 높이맵으로 메시 생성. 가까운 곳은 1m 간격, 먼 곳은 성기게(LOD 또는 청크 2단계 이상)
- 재질: 따뜻한 회베이지 단색 + 노멀로 기복이 드러나게. 텍스처는 나중
- 그림자 받기

**높이 조회**

- `getGroundHeight(x, z): number` 쌍선형 보간
- `getGroundNormal(x, z)` (경사 판단용)
- 순수 함수로 `packages/shared`에 둠(서버 검증에서도 씀). 높이맵 데이터는 인자로 받음
- 클라이언트·서버 모두 `.bin`을 읽음. PNG는 쓰지 않음

## 제외

- 실제 LRO 데이터 선택·변환(별도 작업), 발자국, 먼지

## 완료 기준

- [x] 스크립트를 돌리면 png·bin·json이 생기고, 같은 시드로 같은 결과가 나옴
- [x] `/play`에서 400m 지형이 보이고 큰 크레이터·능선·테두리 언덕이 구분됨
- [x] 평탄 구역 3곳의 높이가 0 ± 0.05m
- [x] `getGroundHeight` 단위 테스트: 평탄 구역, 크레이터 바닥, 격자 사이 보간
- [x] 내장 그래픽 기준 지형만 있을 때 60fps
