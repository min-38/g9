# 결정 기록

> 한 줄씩, 최신이 위. 형식: 날짜 · 결정 · 관련 문서

- 2026-12-15 · 오래된 탐사선을 (120, 120)에서 (26, -24)로 옮김. 에어록 외부 해치에서 약 28m라 걸어서 금방 가는 사진 명소. 카메라가 해치를 보게 돌리고, 높이는 발판 자리 지면 중 가장 낮은 값, 충돌은 몸체만 (G9-18) · concept/world.md

- 2026-12-15 · 외부 API 캐시는 실시간 서버(Colyseus)가 생기기 전까지 Next 라우트(`/api/*`)가 맡음. ISS TLE는 2시간 캐시. ISS는 키운 지구 비율대로 궤도를 키우고 고도는 5배 과장(예외, 실제 비율이면 지구 가장자리에 붙어 안 보임)해 점으로 그림 (G9-28) · tech/external-apis.md, specs/g9-28-iss.md
- 2026-12-15 · 카메라가 벽에 막혀 2m 안으로 다가오면 내 캐릭터를 흐리게 함. 헬멧·머리·몸이 겹쳐도 비치도록 알파 블렌딩 대신 디더 투명(alphaHash)을 씀 (G9-26) · system/movement.md
- 2026-12-15 · 기지 위치를 달 남위 50°, 경도 0°로 둠. 지구가 북쪽 하늘 고도 약 40°(칭동 ±7°)에 보임. 지형 구역(G9-19)이 정해지면 바꿈. 밤 조명은 지구 방향 푸른 방향광(지구 밝은 면 비율만큼) (G9-27) · concept/world.md, specs/g9-27-sky.md
- 2026-12-15 · 이동 물리를 실제 달 기준으로 바꿈: 걷기 1.2 m/s, 지상 가속 1 m/s², 점프 0.5 m, 공기 저항 0, 점프 중 수평 조작 없음(제트팩 상태에서만), 연료 0이면 자유낙하(낙하산 삭제). 조작감 예외는 플레이 테스트 뒤 (G9-20) · system/movement.md
- 2026-12-15 · 조작감 예외: 걷기 2.0 m/s, 지상 가속 6 m/s²(실제 기준 1.2 m/s·1 m/s²가 답답함) (G9-20) · system/movement.md
- 2026-12-15 · 뛰듯 걷기는 물리로 구현(디딤 0.15s, 0.05m 도약, 비행 중 조작 없음, 걸음은 착지로 치지 않음). 시각 효과만 쓰는 방식은 WALK_HOP_PHYSICS = 0으로 남김 (G9-20) · system/movement.md
- 2026-12-15 · 3인칭 카메라 가림 검사에서 가구를 빼고 지형·기지 구조물만 봄. 앉으면 몸이 의자·책상에 붙어 카메라가 머리 속으로 당겨졌음. 가까울 때 캐릭터 반투명은 G9-26 (G9-21) · system/movement.md
- 2026-12-15 · 열람실을 지름 10m, 중심 (15, 0)으로 넓히고 입구 양옆 책장을 빼 창가 1인석 5개와 6인 공용 테이블을 둠. 11자리는 좌석 JSON의 자세 원점과 의자 옆·뒤 일어설 곳을 쓰고, 앉기 탐색도 그 진입점 기준으로 함. 제작 배치의 의자(책상에서 0.78m, 테이블 중심선에서 0.90m)는 공부 자세 엉덩이가 좌면 앞 허공에 떠서 의자만 정면으로 0.103m 당김(0.677m, 0.797m, 최단 간격 1.44→1.58m) (G9-21) · concept/world.md, system/interaction.md
- 2026-12-15 · Esc 메뉴(설정·조작·휠 편집)는 우측이 아니라 화면 가운데에 띄움. 친구·요청·사용자·정보 카드는 우측 유지 (G9-16) · system/interaction.md
- 2026-12-15 · 머리 위 닉네임은 차콜 바탕을 빼고 글자를 키워(15px, 그림자) 머리 바로 위에 붙임 (G9-16) · system/interaction.md
- 2026-12-15 · 머리 위 닉네임은 본인 옅은 파랑, 친구 민트, 그 외 유저 회백색으로 구분함 (G9-16) · system/interaction.md
- 2026-12-15 · MVP 2 UI는 구석 분산형 HUD를 따르고 친구·요청·채널 사용자·정보 카드·설정은 우측 패널 하나를 공유함 (G9-16) · system/interaction.md
- 2026-12-15 · 앉기는 E로 가장 가까운 빈 자리(수평 0.6m, 작업 초기값 1.2m는 멀리서도 앉아져 줄임)에 앉고 E·이동·점프로 일어섬. 자리는 허브 벤치 8, 에어록 벤치 3, 라운지 소파 5부터 등록하고 열람실 의자 5는 G9-21 뒤로 미룸. 공부 자세에서 일어설 때는 손을 거두는 구간을 거침 (G9-23) · system/interaction.md
- 2026-12-15 · 클럽 외피는 지붕과 벽이 이어지는 무광 차콜 바둑알형으로 바꾸고, 남서쪽 출입구에 양개 미닫이문을 둠 (G9-15) · concept/art.md, specs/g9-15-club.md
- 2026-12-14 · 기지 밖 클럽을 지름 14m의 독립 실내 모듈로 확정. 어두운 실내에서 무빙라이트 13개가 무대와 플로어를 계속 훑음 (G9-15) · concept/world.md, specs/g9-15-club.md

- 2026-12-14 · 열람실에 북·동·남을 잇는 곡면 통창을 두고 1인 책상 다섯 자리에서 바깥을 볼 수 있게 함 (G9-14) · concept/world.md, tech/assets.md
- 2026-12-14 · 실내 소품 충돌은 소품마다 모델 경계 상자 하나(배치 JSON의 회전 반영)로 계산. 곡선 소파는 고리 조각 모양으로 막아 앞을 지나갈 수 있음, 러그는 충돌 없음 (G9-14) · system/movement.md
- 2026-12-14 · 기지 충돌은 Rapier 없이 돔·에어록·통로를 두께 0.2m 껍데기 + 출입구 2.5m 구멍으로 계산해 실내 보행과 지붕 착지를 함께 지원함. 캐릭터 몸 반지름 0.4m, 천장 간격은 머리 기준 0.3m (G9-12, G9-13) · system/movement.md
- 2026-12-14 · 두 번째 춤 `dance_02`는 앞뒤 스텝과 반대쪽 팔 동작으로 구성하고, 이동하면 해제되는 반복 클립으로 추가함 · tech/assets.md, system/interaction.md
- 2026-12-14 · 숫자 제스처는 오른손 검지부터 펴고, 6~10은 오른손의 5에 왼손의 1~5를 더함 · system/interaction.md
- 2026-12-14 · 우주복 프리셋 10색은 `suit_main`에 적용하고 모델 기본색은 오이스터로 둠 (G9-9) · concept/art.md
- 2026-12-14 · UI 기본 언어는 영어(언어 선택이 생기기 전까지 en 고정) · concept/overview.md
- 2026-12-14 · Vercel 연결은 MVP 1이 모두 끝난 뒤에 함(MVP1-01에서 뺌). 실시간 서버는 colyseus 메타 패키지 대신 @colyseus/core + @colyseus/ws-transport(메타 패키지의 git 의존성 uWebSockets.js를 pnpm이 막음) · specs/mvp1-setup.md, tech/architecture.md
- 2026-12-14 · Jira 기능 레이블(area:*)은 작업마다 하나만. Jira가 레이블을 알파벳순으로 정렬해서 '첫 번째 = 커밋 area' 규칙이 성립하지 않음 · process/jira.md, process/git.md
- 2026-12-14 · 저장소 첫 커밋만 작업 키 없이 main에 커밋·직접 푸시, 이후는 Git 작업 규칙대로. @design/은 저장소에 올리지 않음 · process/git.md
- 2026-12-14 · Jira·Git 규칙을 Confluence에서 docs/process/로 옮겨 g9는 Confluence를 거치지 않음. 작업 영역 레이블은 g9 목록(design·3d·animation·frontend·backend·infra·qa), 기능 레이블 area:*는 공통 규칙대로 · process/jira.md, process/git.md
- 2026-12-14 · 기지 돔 충돌은 겉모양(반타원체) 높이 그대로, 돔 위에 설 수 있음. 원기둥 충돌은 허공에 서게 돼서 기각 · specs/mvp1-scene.md
- 2026-12-14 · 점프는 스페이스를 누르는 즉시, 0.2초 넘게 누르고 있으면 제트팩으로 전환(뗄 때 판정하면 최대 0.2초 지연) · system/movement.md
- 2026-12-14 · 맵 경계는 중심 기준 원형(반지름 180m 밀어냄, 200m 한계), 월드맵 그림도 원으로 수정 · concept/world.md
- 2026-12-14 · 높이맵은 PNG와 같은 값의 raw Uint16 .bin을 같이 두고 코드는 .bin을 읽음(브라우저가 16bit PNG를 8bit로 디코딩) · tech/assets.md
- 2026-12-14 · 공중 수평 속도도 WALK_SPEED까지만, AIR_DRAG는 이동 입력 없을 때만(서버 검증 상한 1.3배와 맞춤) · system/movement.md
- 2026-12-14 · 문서를 저장소 docs/에 컨셉·시스템·기술·명세·ERD로 나눠 관리, Confluence는 사람용 요약 · README.md
- 2026-12-14 · 렌더링은 React Three Fiber 유지(Godot 웹 검토 후 기각: UI·로그인·로딩·AI 코딩 면에서 불리) · tech/architecture.md
- 2026-12-14 · 저장소는 pnpm 모노레포(apps/web, apps/server, packages/shared), 물리·이동 로직은 shared에서 서버와 공유 · tech/architecture.md
- 2026-12-14 · 낮밤은 실제 태양 위치 그대로, 밤에는 지구빛과 조명으로 밝힘 · concept/world.md
- 2026-12-14 · 스폰은 첫 접속만 착륙장, 이후 허브 · concept/world.md
- 2026-12-14 · 맵 400 x 400m 평면, 특정 명소 없는 실제 달 지형(LRO), 기지 중앙·클럽 동쪽 75m·착륙장 남쪽 115m · concept/world.md
- 2026-12-14 · 기지는 허브·열람실·라운지·에어록 4모듈, 평면 배치 확정, 바깥 출입은 에어록 하나 · concept/world.md
- 2026-12-14 · 클럽은 기지 밖 지붕 없는 야외 무대 · concept/world.md
- 2026-12-13 · 서버는 한국 한 곳으로 시작, 채널은 지역 구분 없이 표시, 필요 시 지역 서버 추가 · tech/architecture.md
- 2026-12-13 · 분석은 GA4(EU·영국 동의 후, 광고 기능 끔, 2개월 보관) · tech/compliance.md
- 2026-12-13 · 신고·제재 기록 1년 보관 · tech/compliance.md
- 2026-12-13 · 가입 연령 한국 만 14세, 해외 만 16세 · tech/compliance.md
- 2026-12-13 · 3D 전용, 3인칭 자유 시점 카메라(오른쪽 드래그 회전, 휠 줌) · system/movement.md
- 2026-12-13 · Jira는 칸반 + 백로그, 라벨 design/3d/animation/frontend/backend/infra/qa · concept/overview.md
- 2026-12-12 · 이름 g9, PC 웹 전용, MVP는 달 · concept/overview.md
- 2026-12-12 · 서버 일부 검증, Supabase, 구석 분산형 UI, 무료 티어, 내장 그래픽 60fps · tech/architecture.md
- 2026-12-12 · 게스트는 채팅 쓰기 불가·회색 우주복, 친구는 MVP 포함, DM 없음 · system/moderation.md
