# g9 — Claude Code 지침

달 위를 떠다니는 웹 3D 소셜 공간. Next.js + React Three Fiber + Colyseus + Supabase, pnpm 모노레포.

## 문서 읽는 법

- 작업 시작 전에 `docs/README.md`의 표에서 해당 작업 문서만 읽음. docs 전체를 읽지 않음
- 명세(`docs/specs/*.md`)가 있는 작업은 그 파일 + 거기 링크된 문서만 읽음
- 문서와 다르게 구현해야 하면 먼저 물어봄. 합의되면 문서를 고치고 `docs/decisions.md`에 한 줄 추가
- Jira 작업 등록은 `docs/process/jira.md`, 브랜치·커밋·PR은 `docs/process/git.md`를 따름. 이 저장소에서는 Confluence 규칙 문서(작업 등록 규칙, Git 작업 규칙)를 읽지 않음

## 구조

- `apps/web` Next.js. 게임 코드는 `apps/web/src/game/`
- `apps/server` Colyseus (MVP 2부터)
- `packages/shared` 물리 상수, 이동 로직(`step`), 지형 높이 조회, 월드 좌표, 메시지 타입. 서버와 클라이언트가 같이 씀
- `public/models/*.glb`, `public/terrain/` 에셋 (Codex 담당. 코드는 이름·규격만 따름)

## 규칙

- 좌표: 1단위 = 1m, Y 위, 북쪽 = -Z, 동쪽 = +X, 원점 = 기지 허브 중심
- 물리 수치는 `packages/shared/src/physics.ts`에만 둠. 다른 곳에 숫자를 하드코딩하지 않음
- 이동 로직은 렌더링과 분리된 순수 함수로, 단위 테스트를 같이 씀
- 매 프레임 값은 React 상태 대신 ref + `useFrame`
- 에셋이 없으면 같은 크기·원점의 임시 모델로 대체하는 로더를 거침
- 열람실 책상 5개는 `base_library`의 북·동·남 곡면 통창을 향하도록 배치함
- `club_outdoor`는 실내 클럽 에셋 키. 곡면 충돌·양개문 연동과 `club_lighting_loop`는 [G9-15 명세](docs/specs/g9-15-club.md)를 따름
- 춤 클립 `dance_01`과 `dance_02`는 캐릭터가 움직일 때까지 반복 재생함
- TypeScript strict. 커밋 전 `pnpm lint`, `pnpm test`, `pnpm build`
- UI 문구는 한국어·영어 두 벌(i18n 키로)
- 개인정보(닉네임·이메일·채팅)를 GA나 로그로 보내지 않음

## 하지 않는 것

- 문서에 없는 기능 추가, 스포티파이 연동, 유료 재화·확률형 아이템, 채팅 원문 저장
