# [MVP1-01] 프로젝트 뼈대

> 라벨: infra, frontend · 선행: 없음
> 읽을 문서: [../tech/architecture.md](../tech/architecture.md) (저장소 구조)

## 목표

모노레포를 만들고 `/play`에서 빈 3D 장면이 뜨는 상태까지 만듦.

## 범위

- pnpm workspaces 모노레포: `apps/web`, `apps/server`(빈 Colyseus 프로젝트, MVP 2에서 사용), `packages/shared`
- `apps/web`: Next.js(App Router) + TypeScript + ESLint + Prettier
- `/` 랜딩 자리(제목과 "들어가기" 버튼만), `/play` 게임 화면
- `/play`는 R3F `<Canvas>`를 `dynamic(..., { ssr: false })`로 불러옴
- `packages/shared/src/physics.ts`: [movement.md](../system/movement.md)의 수치 초기값 표를 상수로 옮김
- `packages/shared/src/types.ts`: 이동 상태 `'ground' | 'ascend' | 'float' | 'descend'`
- 개발용 디버그 패널(leva 등): 물리 상수를 실시간으로 바꿔볼 수 있게. 프로덕션 빌드에서는 빠짐

## 제외

- 로그인, DB, 서버 연결, 배포(Vercel 연결은 MVP 1이 모두 끝난 뒤)

## 완료 기준

- [ ] `pnpm dev`로 웹이 뜨고 `/play`에서 검은 화면 + 테스트용 바닥 평면이 보임
- [ ] `packages/shared` 상수를 `apps/web`에서 import해서 씀
- [ ] `pnpm build`와 `pnpm lint` 통과
- [ ] 디버그 패널이 개발 모드에서만 보임
