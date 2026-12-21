# g9 문서 지도

> 작업 전에 이 표에서 필요한 문서만 골라 읽음. 전체를 읽지 않음.
> 문서와 코드가 다르면 문서가 기준. 문서를 바꿔야 하면 바꾸고 decisions.md에 한 줄 남김.

## 작업별로 읽을 문서

| 작업 | 읽을 문서 |
| --- | --- |
| MVP 1 명세 작업 | 해당 `specs/mvp1-*.md` + 그 안에 적힌 문서만 |
| 이동·물리·카메라 | system/movement.md |
| 지형·맵·배치 좌표 | concept/world.md |
| 3D 모델·애니메이션(Codex) | tech/assets.md, concept/art.md, concept/world.md |
| 멀티플레이·서버 | tech/architecture.md, tech/server-authority.md |
| DB·로그인 | erd/erd.md, erd/schema.sql |
| 채팅·제스처·친구·HUD | system/interaction.md |
| 신고·제재·관리자 | system/moderation.md |
| 집중 기록·BGM·클럽 | system/focus-music.md |
| 첫 접속 흐름 | system/onboarding.md |
| 하늘 데이터 | tech/external-apis.md |
| 개인정보·쿠키·GA·약관 | tech/compliance.md |
| 서비스 방향·범위 확인 | concept/overview.md |
| Jira 작업 등록 | process/jira.md |
| 브랜치·커밋·PR | process/git.md |

## 폴더

- `concept/` 컨셉: 무엇을 왜 만드는지 (overview, world, art)
- `system/` 시스템: 기능이 어떻게 동작하는지 (movement, interaction, focus-music, onboarding, moderation)
- `tech/` 기술: 어떻게 구현하는지 (architecture, server-authority, assets, external-apis, compliance)
- `specs/` 작업 명세: Jira 작업 1개 = 파일 1개. 범위·제외·완료 기준
- `process/` 작업 방식: Jira 작업 등록, 브랜치·커밋·PR (jira, git). Confluence 대신 이 문서가 기준
- `erd/` 데이터 모델
- `images/` 평면도·배치도
- `decisions.md` 결정 기록

## 명세 목록

| ID | 파일 | 선행 |
| --- | --- | --- |
| MVP1-01 | specs/mvp1-setup.md | - |
| MVP1-02 | specs/mvp1-terrain.md | 01 |
| MVP1-03 | specs/mvp1-scene.md | 02 |
| MVP1-04 | specs/mvp1-movement.md | 02, 03 |
| MVP1-05 | specs/mvp1-camera.md | 04 |
| G9-15 | specs/g9-15-club.md | MVP1-03 |
| G9-16 | [system/interaction.md 화면 배치](system/interaction.md#화면-배치-구석-분산형) | - |
| G9-27 | specs/g9-27-sky.md | MVP1-03 |
| G9-28 | specs/g9-28-iss.md | G9-27 |
| G9-33 | specs/g9-33-onboarding.md | G9-17 |
| G9-51 | specs/g9-51-chat-input.md | G9-25 |
| G9-65 | specs/g9-65-space-hud.md | G9-25 |

## 아직 정하지 않은 것

- 효과음 목록, 착륙 연출 상세
- BGM 확보, 이름·도메인·상표, 다국어 범위, 베타 홍보 채널
