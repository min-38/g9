# 아키텍처

> 다루는 것: 기술 스택, 저장소 구조, 배포, 서버 지역, 네트워크 동기화, 성능 기준
> 관련: [server-authority.md](server-authority.md), [assets.md](assets.md), [../erd/erd.md](../erd/erd.md)

브라우저가 Three.js로 그리고, Colyseus 서버가 채널(방) 단위로 플레이어 상태를 동기화함. 계정·기록은 Supabase.

## 스택

| 영역 | 선택 | 이유 |
| --- | --- | --- |
| 웹 | Next.js(App Router) + TypeScript, Vercel | 랜딩·로그인·프로필·관리자 |
| 게임 화면 | React Three Fiber(Three.js), drei | Next.js 안에서 클라이언트 전용 |
| 물리 | 직접 구현(높이맵 충돌). 메시 충돌이 복잡해지면 Rapier | 저중력·부유·관성 정도라 단순함 |
| 실시간 서버 | Colyseus(Node.js), OCI 상시 VM | 방 단위 상태 동기화. Vercel 함수는 실행 시간 제한으로 부적합 |
| DB·로그인 | Supabase(PostgreSQL + Auth + RLS) | |
| 천체·위성 | astronomy-engine, satellite.js | 클라이언트 계산 |
| 분석 | Google Analytics 4(동의 모드) | [compliance.md](compliance.md) |

## 저장소 구조 (모노레포, pnpm workspaces)

```
apps/web/          Next.js. app/(site) 랜딩·로그인, app/play 게임, app/admin 관리자
apps/web/src/game/ R3F 게임 코드: scene, player, camera, terrain, sky, ui(HUD)
apps/server/       Colyseus. rooms/MoonRoom.ts, 검증 로직
packages/shared/   클라이언트·서버 공용: 물리 상수, 이동 상태 타입, 메시지 타입, 검증 함수
public/models/     glb 에셋 / public/terrain/ 높이맵
docs/              기획 문서(이 폴더)
```

- 물리 상수와 연료 계산은 `packages/shared` 한 곳에만 둠. 서버 검증이 같은 코드를 씀
- 매 프레임 바뀌는 값은 React 상태 대신 `useFrame`과 ref로 처리
- 게임 화면은 `dynamic(..., { ssr: false })`로 불러옴

## 배포

| 대상 | 위치 | 비용 |
| --- | --- | --- |
| 웹 | Vercel 무료 | 0 |
| 실시간 서버 | OCI 무료 VM, 춘천·서울 리전 | 0 |
| DB·로그인 | Supabase 무료, 서울 리전 | 0 |
| 도메인 | 미정 | 연 도메인 비용 |

- 무료 한도는 개발 시작 시점에 다시 확인

## 서버 지역

- 한국 한 곳으로 시작. 채널 목록은 지역 표시 없이 하나로 보여주고 해외 사용자도 같은 채널에 들어옴
- 특정 지역 사용자가 채널 하나를 채울 만큼 늘면 그 지역에 Colyseus 서버를 추가함. 자동 입장은 가까운 서버로, 친구 채널 이동은 지역 무관. DB는 서울 유지

## 네트워크

- 위치·속도·이동 상태를 10~15Hz로 전송, 받는 쪽에서 보간
- 내 캐릭터는 내 화면에서 바로 움직임(클라이언트 예측). 해외 지연(150~300ms)을 가리는 핵심
- 100m 밖 플레이어는 전송 빈도·애니메이션 품질을 낮춤
- 제스처·상태 변경·채팅은 이벤트로 보냄
- 재접속: 1분 안이면 같은 채널·위치·상태로 복귀(Colyseus reconnection). 그 사이 캐릭터는 제자리 정지

## 성능 기준

- 내장 그래픽 노트북에서 50명 채널 60fps
- 렌더 상한: 초당 60프레임(화면 주사율이 높아도 넘지 않음), 기기 픽셀 비율 1.5. 값은 `apps/web/src/game/quality.ts`
- 저사양 모드: 그림자 끄기, 파티클 줄이기(제트팩 연기·착지 먼지 입자 절반), 위성 수 줄이기(8 + 4), 렌더 해상도 낮추기(기기 픽셀 비율 상한 0.75). 설정 탭에서 켜고 `g9.prefs`에 저장. 해상도 값은 `apps/web/src/game/quality.ts`
- 지형은 거리별 해상도(LOD). 카메라가 문이 닫힌 클럽 안에 있으면 클럽 밖(지형·기지·착륙선·소품)을 그리지 않음. 기지 방은 창과 통로로 밖이 보여 그대로 그림
- glb는 Draco·Meshopt 압축, 용량 기준은 [assets.md](assets.md)
