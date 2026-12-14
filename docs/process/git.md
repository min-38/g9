# Git 작업 규칙

> 다루는 것: 작업 키, 브랜치, 커밋, PR
> 관련: [jira.md](jira.md)
> Confluence 'Git 작업 규칙'(v3, 2026-12-12)을 옮겨 g9에 맞춤. g9는 이 문서가 기준이고 Confluence는 읽지 않음

## g9 저장소

- 저장소 하나(pnpm 모노레포): `min-38/g9`. 폴더 구성은 [../tech/architecture.md](../tech/architecture.md)
- 예외: 저장소 첫 커밋은 작업 키 없이 `main`에 바로 커밋하고 `main`에 직접 푸시함(main·develop이 없고 Jira 작업도 없던 때)
- `@design/`(디자인 참고 이미지)은 올리지 않음. `.gitignore`에 있음

## 작업 키

- 브랜치 이름, 커밋 제목, PR 제목에 같은 Jira 작업 키(`G9-N`)를 쓴다. 이 키 하나로 작업과 코드를 서로 찾는다
- 저장소에 GitHub for Jira 앱이 연결돼 있으면 키가 든 브랜치·커밋·PR이 작업에 자동으로 붙는다

## 브랜치

| 브랜치 | 용도 |
| --- | --- |
| `main` | 기본 브랜치. 확인이 끝난 코드만 들어감 |
| `develop` | 작업 PR이 모이는 곳. 확인한 뒤 한 번에 `main`으로 보냄 |
| `G9-N` | 작업 브랜치. 작업 하나에 하나 |

- 이름은 작업 키 그대로: `G9-3`
- 최신 `origin/develop`에서 딴다: `git switch -c G9-12 origin/develop`
- PR이 열린 브랜치는 이름을 바꾸지 않는다. GitHub이 PR을 닫고 다시 열 수 없다
- `develop`이 없으면 처음 한 번 `origin/main`에서 만든다

## 커밋

**형식**

```text
type(area): 한글 제목 (작업 키)
```

**예시**

```text
feat(engine): 저중력 점프와 제트팩 추가 (G9-4)
fix(render): 지형이 계단처럼 보이던 문제 수정 (G9-20)
```

**규칙**

- `type`은 영어 소문자, 제목은 한글로 쓴다
- `area`는 작업의 첫 번째 기능 레이블에서 `area:`를 뗄 것 (`area:engine` → `engine`). 레이블은 [jira.md](jira.md)
- 작업 브랜치에만 커밋한다. 커밋마다 빌드가 되게 작게 나눈다

| 유형 | 의미 |
| --- | --- |
| `feat` | 새 동작 추가 |
| `fix` | 버그 수정 |
| `refactor` | 동작은 그대로 두고 구조 변경 |
| `chore` | 빌드, 설정, 의존성 |
| `docs` | 문서 |
| `test` | 테스트 |
| `revert` | 이전 커밋 되돌림 |

**올리지 않는 것**

- `.env`, 키, 토큰, `.DS_Store`, 빌드 산출물, 내보낸 빌드. 목록은 `.gitignore`에 둔다
- 푸시 전에 diff를 확인한다

## PR

### 작업 PR

- `develop`으로 연다 (`gh pr create --base develop`). 제목은 커밋 형식을 따른다
- 합치기: `gh pr merge --squash --delete-branch`
- PR이 작업에 붙었는지 확인한다. 안 붙었으면 작업 본문 참고사항에 PR 링크를 남긴다
- PR을 열면 작업을 `검토 중`으로 옮긴다. `완료`는 검수를 통과한 뒤 옮긴다
- 아래 중 하나라도 해당하면 검토 뒤에 합친다. 그 밖에는 바로 `develop`에 합친다
  - 사용자가 보거나 듣거나 느끼는 변경 (화면, 그림, 소리, 조작, 손맛, 수치, 문구)
  - 새 의존성
  - 작업 내용이나 기획서와 다른 선택
  - 돌리지 못한 테스트나 확인

**본문**

```markdown
## 한 일
## 확인한 것
실제로 돌린 명령과 결과.
## 남은 것
없음 / …

작업: G9-12
```

### develop → main

- 검토가 끝났을 때만 한다
- PR 하나. 제목에 실린 작업 키를 모두 적는다 (`git log origin/main..origin/develop`)
- 합치기: `gh pr merge --merge`. 스쿼시하지 않고 브랜치도 지우지 않는다. `develop`과 `main`이 같은 기록을 유지하게 하기 위함

```text
chore(infra): develop을 main에 합침 (G9-3, G9-12)
```

## 하지 않는 것

- `main`·`develop`에 직접 푸시나 강제 푸시 (`develop`을 처음 만들 때 한 번만 예외)
- 비밀값을 커밋, 로그, URL에 넣기
