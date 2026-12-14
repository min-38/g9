# ERD

> 다루는 것: Supabase 테이블 관계, 컬럼 의미, 쓰기 주체, 보관 기간
> 관련: 실제 SQL [schema.sql](schema.sql), [../tech/compliance.md](../tech/compliance.md), [../system/moderation.md](../system/moderation.md)

MVP 2부터 씀(MVP 1은 DB 없음). 위치·상태 같은 실시간 값은 DB가 아니라 Colyseus 방 상태에만 둠. 채팅 원문은 저장하지 않음.

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1"
    PROFILES ||--o{ FRIEND_REQUESTS : "보냄/받음"
    PROFILES ||--o{ FRIENDSHIPS : "user_a / user_b"
    PROFILES ||--o{ BLOCKS : "blocker / blocked"
    PROFILES ||--o{ REPORTS : "reporter / target"
    PROFILES ||--o{ SANCTIONS : "제재 대상"
    PROFILES ||--o{ FOCUS_SESSIONS : "기록"
    PROFILES ||--o| ADMINS : "관리자 여부"
    ADMINS ||--o{ ADMIN_ACTIONS : "작업"
    REPORTS ||--o{ ADMIN_ACTIONS : "처리 대상(선택)"

    PROFILES {
        uuid id PK "auth.users.id"
        text nickname
        text tag "4자리 숫자, nickname+tag 유일"
        smallint suit_color "프리셋 번호 0~11"
        smallint birth_year
        char2 country "ISO 국가 코드"
        bool onboarded "착륙 연출 봤는지"
        bool friend_requests_enabled
        timestamptz created_at
    }
    FRIEND_REQUESTS {
        uuid id PK
        uuid from_id FK
        uuid to_id FK
        text status "pending accepted declined canceled"
        timestamptz created_at
        timestamptz responded_at
    }
    FRIENDSHIPS {
        uuid user_a PK "user_a < user_b"
        uuid user_b PK
        timestamptz created_at
    }
    BLOCKS {
        uuid blocker_id PK
        uuid blocked_id PK
        timestamptz created_at
    }
    REPORTS {
        uuid id PK
        uuid reporter_id FK "탈퇴 시 null"
        uuid target_id FK "탈퇴 시 null"
        text reason "abuse spam sexual privacy other"
        text detail
        jsonb chat_snapshot "신고 시점 최근 채팅"
        text channel
        text status "open resolved dismissed"
        timestamptz created_at
        timestamptz resolved_at
    }
    SANCTIONS {
        uuid id PK
        uuid user_id FK "탈퇴 시 null"
        text identity_hash "재가입 확인용 해시"
        text type "chat_mute suspend ban"
        timestamptz until "null이면 영구"
        text reason
        uuid created_by "null이면 자동 조치"
        timestamptz created_at
    }
    FOCUS_SESSIONS {
        uuid id PK
        uuid user_id FK
        text activity "study coding reading work writing drawing music rest"
        timestamptz started_at
        timestamptz ended_at "진행 중이면 null"
    }
    ADMINS {
        uuid user_id PK
    }
    ADMIN_ACTIONS {
        uuid id PK
        uuid admin_id FK
        uuid target_id
        uuid report_id FK
        text action
        jsonb detail
        timestamptz created_at
    }
```

## 누가 쓰는가

| 테이블 | 사용자(브라우저) | 서버(service_role) |
| --- | --- | --- |
| profiles | 내 행 읽기, 닉네임·색·onboarded·요청 수신 설정 수정 | 가입 처리(연령·국가 검증 후 생성), 태그 발급 |
| public_profiles(뷰) | 다른 사람 닉네임·태그·색 읽기 | |
| friend_requests | 내가 보낸·받은 요청 읽기 | 생성·응답(거리·차단·횟수 검사 후) |
| friendships | 내 관계 읽기, 삭제 | 생성(수락 시) |
| blocks | 내 차단 읽기·추가·삭제 | |
| reports | 없음 | 생성(채팅 스냅샷은 서버 버퍼에서) |
| sanctions | 내 제재 읽기 | 자동 제한 생성 |
| focus_sessions | 내 기록 읽기 | 시작·종료 기록 |
| admins | 없음 | SQL로만 수정 |
| admin_actions | 관리자만 읽기 | 관리자 작업 시 기록 |

- 관리자는 `is_admin()`으로 reports·sanctions·admin_actions 전체 읽기·수정
- 친구 요청·신고처럼 게임 안 거리나 채팅 버퍼가 필요한 쓰기는 브라우저가 아니라 서버가 함

## 보관과 삭제

- 탈퇴: auth.users 삭제 → profiles 이하 cascade 삭제. reports·sanctions는 user 컬럼만 null
- reports: `resolved_at` 1년 뒤 삭제
- sanctions: `until` 1년 뒤 삭제(영구 정지는 유지)
- 정리는 pg_cron 매일 1회
