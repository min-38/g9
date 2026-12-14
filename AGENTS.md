# g9 — 에이전트 지침 (Codex: 디자인·3D·애니메이션)

달 위를 떠다니는 웹 3D 소셜 공간. 소스 코드는 Claude Code 담당, 이 지침은 디자인·Blender 모델·모션 작업용.

## 문서 읽는 법

- 작업 시작 전에 `docs/README.md`의 표에서 해당 작업 문서만 읽음
- 3D·애니메이션: `docs/tech/assets.md`(규격), `docs/concept/art.md`(스타일), `docs/concept/world.md`(크기·배치)
- 기지는 `docs/images/g9_base_plan.png` 평면도 숫자가 기준. 이미지 생성 결과보다 평면도가 우선
- Jira 작업·커밋: `docs/process/jira.md`, `docs/process/git.md`. Confluence 규칙 문서는 읽지 않음

## 반드시 지킬 규격

- 1 Blender 단위 = 1m. Blender에서는 Z 위로 작업하고 glTF 내보내기의 +Y Up 옵션을 켬
- 방향 대응: Blender -Y(정면 뷰 쪽) = glTF +Z(캐릭터가 보는 방향), Blender +Y = glTF -Z = 북쪽
- 크기·회전 적용(Apply Transform) 후 `.glb`로 내보내기, `public/models/`에 규격 파일 이름 그대로
- 캐릭터: 키 약 1.2m, 원점 발밑, +Z를 바라봄, 손가락 뼈 포함 리그
- 재질 이름: `suit_main`, `suit_accent`, `visor`, `glove`, `jetpack`, `window_glass`
- 애니메이션 이름: `idle`, `walk`, `jump`, `float`, `ascend`, `land`, `sit`, `wave`, `v_sign`, `high_five`, `thumbs_up`, `clap`, `dance_01`, `dance_02`, `num_1`~`num_10`
- 기지 모듈: 원점 바닥 중심, 내부 포함, 통로 연결 구멍 폭·높이 2.5m를 평면도 위치에 정확히
- 열람실은 북·동·남을 잇는 곡면 통창을 두고, 다섯 책상의 착석 시야를 확보함
- 클럽은 지름 14m의 독립 실내 모듈. 바둑알형 외피, 남서쪽 양개 미닫이문, 무대와 무빙라이트는 [G9-15 명세](docs/specs/g9-15-club.md)를 따름
- 용량(압축 후): 캐릭터 1MB, 모듈·클럽 각 2MB 이하
- 모든 방향에서 보이게(뒷면·윗면 생략 금지), 로고·글자 없음
- 지형 높이맵: `public/terrain/moon_heightmap.png` + 같은 값의 `.bin`(raw Uint16) + `.json`. 형식은 `docs/tech/assets.md`

## 스타일 요약

로우폴리, 둥근 형태, 채도 낮은 파스텔(흰·연회색 + 민트·주황 포인트), 차분한 귀여움. 자세한 건 `docs/concept/art.md`.

## 규격을 바꿔야 할 때

먼저 물어봄. 합의되면 `docs/tech/assets.md`와 이 파일, `CLAUDE.md`를 같이 고치고 `docs/decisions.md`에 한 줄 추가.
