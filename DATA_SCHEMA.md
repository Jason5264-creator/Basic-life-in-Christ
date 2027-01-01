# 데이터 호환성 기준 2.3.249
|위치|보존 기준|
|---|---|
|IndexedDB basic-note v2|records의 id, cat, sub, date, f, created, updated와 audios/photos ID 배열을 유지한다. audios 및 photos 저장소의 같은 ID에 실제 Blob이 있다.|
|IndexedDB malsseum-viewer v1 / kv|memo:와 ink:는 수정 시각 t가 최신인 자료를 유지한다. rec:역본:키와 mv-recs2 색인이 일치해야 한다. 기존 rec:키와 mv-recs 이전 실패 시 원본 보존을 검사한다.|
|localStorage bn-*|bn-deleted는 ID별 삭제 시각이다. 삭제 시각이 updated 이상이면 삭제가 우선한다. bn-calmemo의 날짜별 t/a/h/u, bn-gp의 list/del, bn-money의 tx/del/예산·목표를 보존한다.|
|localStorage mv-*|mv-read, mv-bms, mv-vmk, mv-memos, mv-mycmt, mv-plan, mv-pos, mv-cmp, mv-pars 등은 내용과 화면 상태를 구분해 대조한다. MV_KEYS와 importData 양쪽을 확인한다.|
|암송|u61 사용자 항목의 i와 m61 상태, rv61 일정, n61 노트, w61 본문 등의 연결을 유지한다. x61/h61/e61/c61/bg61/vs61도 백업 대상이다. 같은 ID의 다른 구절을 병합할 때 연결 키를 함께 변환해야 한다.|

## 일반 백업과 자료 백업
basic-note v3 JSON은 exported, records, audios, photos, deleted, bible, memo, cal, gp, money, profile을 담는다. 첨부는 data URL로, 성경 Blob은 _blob 표시와 함께 직렬화한다. bible은 malsseum-viewer의 ls 및 kv 쌍 목록, memo는 memorize60의 ls 문자열 맵이다.

일반 백업은 tr/hym/dic/wd/orig/mhc/ekbase/cmt 접두 자료를 제외한다. 가져온 역본·찬송가·사전·원전 분해·주석은 basic-life-files.json이 든 별도 자료 ZIP도 보존한다. 일반 JSON에는 개인 기록이 평문으로 들어가므로 실제 파일을 공유하거나 테스트에 사용하지 않는다.

## 검증 원칙
내보낸 시각을 제외하고 표본 원본과 복원 후 재출력 값을 비교한다. 키의 존재만으로 통과 처리하지 않는다. 부분 실패 시 원래 기록·삭제 이력·첨부 모두 보존되어야 한다. 여러 저장소에 걸친 쓰기에는 별도 복구 설계가 필요하다.

## Phase 2-B
일반 백업 버전 3과 DB 구조를 유지한다. 암송 u61 병합은 r·x가 같은 항목을 재사용하고 다른 항목의 번호 충돌 시 새 번호에 m61/x61/h61/e61/n61/rv61/w61 연결을 옮긴다. mv-cmp 등 설정은 기존 값이 없을 때만 가져온다. mv-mdhint의 on/off/auto는 JSON이 아닌 원래 문자열을 그대로 읽는다. 구형 rec:키 녹음은 새 본문·목록 저장 후 정리하고 대상이 이미 있으면 원본을 남긴다.

## Phase 2-B.1
basic-note v2의 photos에 일반 ID(문자열·숫자)와 구분되는 배열 키 ["basic-life","restore-v1"]를 복원 중에만 사용한다. 사진 데이터가 아닌 내부 기록이다. 새 DB나 저장소를 만들거나 DB 버전을 올리지 않는다. 일반 백업에서는 제외한다. version은 1, previous는 성경 kv 이전 값 목록, settings는 [키, 이전 값, 목표 값] 목록이다. 성공 시 마지막 기록 저장 트랜잭션에서 삭제하고 실패 시 원복 후 삭제한다. 일반 사용자 백업을 대신하지 않는다. 저장 공간이 부족하거나 복구가 중단되면 이 항목을 임의 삭제하지 않는다.

암송 텍스트에는 M, U 외에 선택적으로 X, H, E, CN, N, W, RV가 있다. 기존 백업에 없는 항목은 보존하고 일정은 진도에 맞춰 조정한다. 독립 암송 앱의 텍스트 복원은 입력한 항목을 교체하는 동작을 유지한다. 기기별 자료 병합은 메인 일반 백업으로 수행한다.

## Phase 2-C.2
저장 형식 변경 없음. basic-note v2와 malsseum-viewer v1, 기존 localStorage 키, 일반 백업 v3 및 복구 기록 v1을 유지한다. 스키마 이전 작업은 없다. 일반 백업의 첨부 배열에는 내부 복구용 배열 키를 넣지 않는다. 성경 상세 데이터의 Blob 변환과 일반 백업 첨부 변환은 같은 함수를 사용한다.

## Phase 2-C.3
기본 60구절은 0~59, 180구절은 100~279, 새 사용자 구절은 1000 이상에서 기존 방식으로 번호를 정한다. 본문 목록을 재정렬하면 저장된 번호의 의미가 바뀔 수 있다. u61, m61, n61, rv61 등 기존 키와 형식을 유지한다. 두 앱은 동일 출처와 브라우저 프로필에서 저장값을 공유한다. 기기 간 자동 동기화는 포함하지 않는다.

## Phase 2-C.4
검색은 기존 본문을 읽으며 새 저장 키 없음.

## Phase 2-C.5~8
DB와 가져오기 형식 변경 없음.

## Phase 3 검토본
검토 전용 설정은 메모리에서 유지. 실제 앱과 다른 출처에서 사용한다.

## Phase 4 검토본
새 저장 키 없음. 기존 편집기를 열면 기존 자동 저장 규칙이 적용된다. 검토 전용 프로필에서 가상 자료로만 사용한다.

## Phase 5-A 검토본 안정화
저장 형식과 사용자 데이터 변경 없음. 자동 검사는 격리된 임시 브라우저에 합성한 무음 WAV, 모의 기록과 구절 메모를 사용한다.

## Phase 5-B 통합
기존 DB와 설정을 사용한다. 새 화면 글꼴 설정은 현재 세션에서만 유지한다. 별도 파일은 운영 사이트의 브라우저 저장소와 연결되지 않는다.

## QT 본문 안내줄
기존 word/med 및 f.qt 유지. 안내 상태는 저장하지 않는다.

## QT 새로고침 복원
sessionStorage bl-qt-reload에는 사용 날짜와 QT 날짜만 임시 저장한다.

## QT 세로 이어 읽기
저장 형식 변경 없음.

## v2.3.256 설정 키
localStorage `hub-dark` (`light` | `dark` | `auto`)에 통합 다크 모드 설정을, `bn-home` (`{preset, order, hide, seen}`)에 오늘 화면 카드 표시·순서 설정을, `bn-med-aiq`에 말씀 기록 묵상 도우미의 사용자 지정 AI 질문을 저장한다. `bn-gp-hide`와 양방향 동기화하며 기존 기록·백업 v3 형식과 호환성을 그대로 유지한다.

## v2.3.260 theWord 지도 · 도서 로컬 저장
가져온 theWord 지도(`.map.twm`)와 도서(`.gbk.twm`) 목록은 localStorage `mv-maps` · `mv-books`에, 목차·이미지 Blob·본문 청크는 IndexedDB `kv`의 `twmap:*` · `twgbk:*` 키에 저장한다. 대용량 자료이므로 JSON 백업에서는 제외하며 기존 백업 v3 호환성을 유지한다.

## v2.3.261 주석 · 도서 영문 사전 설정
주석 및 theWord 도서 모달 상단의 `📖 사전` 켜기/끄기 상태는 localStorage `mv-moddic` (기본값 `true`)에 저장한다.


