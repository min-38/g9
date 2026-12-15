# 에셋 규격

> 다루는 것: Blender → glb 파이프라인, 파일 이름·위치, 좌표·원점, 재질·애니메이션 이름, 용량
> 관련: [../concept/art.md](../concept/art.md), [../concept/world.md](../concept/world.md)

코드와 에셋이 서로 기다리지 않도록 규격을 먼저 정함. 코드는 같은 이름의 임시 모델(캡슐·박스)로 먼저 개발하고, 규격에 맞는 실제 모델을 넣으면 코드 수정 없이 교체됨.

## 파이프라인

1. Blender에서 모델링·리깅·애니메이션
2. 크기·회전 적용(Apply Transform) 후 glTF 2.0(.glb) 내보내기
3. gltf-transform으로 Draco·Meshopt 압축
4. gltfjsx로 컴포넌트 변환, useGLTF로 불러옴

- 재질은 단색이나 버텍스 컬러 위주. 셰이더 노드 무늬는 안 넘어가므로 필요하면 텍스처로 구움
- 3D 자유 시점이라 모든 방향에서 보이게 만듦(뒷면·윗면 생략 금지)
- 기지 모듈은 내부까지 포함(벽 두께 있음, 창은 뚫림)

## 파일

| 파일 | 내용 |
| --- | --- |
| `public/models/astronaut.glb` | 캐릭터 |
| `public/models/base_hub.glb` | 허브 돔 |
| `public/models/base_library.glb` | 북·동·남 곡면 통창이 있는 열람실 돔. 외경 10, 높이 4.5, 서쪽 출입구 2.5 x 2.5 |
| `public/models/prop_library_desk.glb` | 창가 1인 책상. 1.08 x 0.66, 상판 0.6605, 뒤 턱 포함 0.6815 |
| `public/models/prop_library_shared_table.glb` | 6인 공용 테이블. 2.30 x 0.90, 상판 0.6605 |
| `public/models/prop_library_chair.glb` | 열람실 의자. 폭 0.50, 깊이 0.41, 등받이 포함 0.729, 로컬 +Z 정면, 좌면 0.415, 좌면 앞 z 0.13 |
| `public/models/base_lounge.glb` | 라운지 돔 |
| `public/models/base_airlock.glb` | 에어록 |
| `public/models/base_corridor_4m.glb`, `base_corridor_3m.glb` | 통로 |
| `public/models/club_outdoor.glb` | 실내 클럽. 배치 코드에서 쓰는 에셋 키를 유지함 |
| `public/models/landing_pad.glb`, `lander.glb` | 착륙장, 착륙선 |
| `public/models/prop_*.glb` | 그 밖의 소품(소파, 탐사선 등) |
| `assets/lunar_base_prop_placements.json` | 실내 소품 배치(모델, 방, 위치, rotationY). 코드가 그대로 읽어 그림·충돌에 씀 |
| `assets/lunar_library_seats.json` | 열람실 11자리의 공부 자세 원점·방향(`avatar`)과 일어설 곳(`stand`). 원본 `assets/lunar_library.blend` |
| `public/terrain/moon_heightmap.png` | 400 x 400m 높이맵(16bit 회색조), 높이 범위는 파일 옆 json에 기록. 원본·미리보기용 |
| `public/terrain/moon_heightmap.bin` | PNG와 같은 값의 raw Uint16(little-endian). 코드는 이 파일을 읽음(브라우저는 PNG를 8bit로 디코딩해 정밀도가 깨짐) |
| `public/terrain/moon_heightmap.json` | `{ sizeM: 400, minH, maxH }` |
| `public/terrain/moon_regolith_color.webp` | 지표 색상 맵(sRGB, 이음매 없이 반복). 월드 X/Z 기준 18m마다 한 장 |
| `public/terrain/moon_regolith_bump.webp` | 지표 범프 맵(색 공간 변환 없음, 색상 맵과 같은 반복). `bumpScale` 0.045 |

## 좌표와 원점

- 1단위 = 1m, Y축이 위, 북쪽 = -Z, 동쪽 = +X
- 캐릭터: 원점은 발밑, +Z 방향을 바라봄, 키 약 1.2m
- 기지 모듈: 원점은 바닥 중심. 코드가 [world.md](../concept/world.md)의 평면 좌표에 배치
- 클럽: 원점은 바닥 중심이며 남서쪽에 독립 노드로 된 양개 미닫이문이 있음. 곡면 단면, 문 이동과 `club_lighting_loop`는 [G9-15 명세](../specs/g9-15-club.md)를 따름
- 통로: 원점은 한쪽 끝 바닥 중심, +X 방향으로 뻗음
- 통로 연결 구멍(폭·높이 2.5m)은 평면 배치와 정확히 맞춤
- 높이맵: 401 x 401, 1px = 1m, 행 우선. 첫 행 = 북쪽 끝(z = -200), 첫 열 = 서쪽 끝(x = -200). 높이 = minH + 값 / 65535 x (maxH - minH)

## 재질 이름

| 이름 | 대상 |
| --- | --- |
| `suit_main` | 우주복 주색(코드가 색 변경) |
| `suit_accent`, `visor`, `glove`, `jetpack` | 캐릭터 부위 |
| `window_glass` | 창 유리(밤에 발광) |

## 캐릭터

- 손가락 뼈 포함 휴머노이드 리그 하나
- 애니메이션 이름: `idle`, `walk`, `jump`, `float`, `ascend`, `land`, `sit_down`, `sit`, `stand_up`, `sit_study`, `wave`, `v_sign`, `high_five`, `thumbs_up`, `clap`, `dance_01`, `dance_02`, `num_1`~`num_10`

- `sit_down`과 `stand_up`은 각 0.8초 동안 한 번 재생. `sit`과 `sit_study`는 반복 재생.
- `sit_down` 끝, `sit`과 `sit_study`의 처음과 끝, `stand_up` 시작은 같은 자세. `stand_up` 끝은 `idle` 시작 자세.
- 착석 클립의 원점은 서 있을 때 발 사이 바닥. 기본 자세의 엉덩이 접촉 높이는 원점에서 약 0.415m.
- 공부 자세는 `prop_library_desk.glb`의 상판(소품 원점 기준 높이 0.6605m)에 맞춤. 캐릭터 원점은 책상 중심에서 책상 정면 쪽으로 0.50m 떨어진 바닥에 두고, 책상을 바라보게 배치해 검수함. 실제 열람실 자리는 `assets/lunar_library_seats.json`의 `avatar` 좌표를 씀.

## 용량 (압축 후)

- 캐릭터 1MB 이하
- 기지 모듈·클럽 각 2MB 이하
