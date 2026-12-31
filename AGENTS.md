# Basic Life in Christ 개발 원칙
- 사용자에게 한국어로 목적과 영향, 작업 결과와 미검증 범위를 설명한다.
- main을 직접 바꾸지 않는다. 별도 브랜치에서 작은 단위로 작업하고 변경 전후 TEST_PLAN.md를 실행한다. 운영 배포와 주요 구조·기능·디자인 변경은 각각 운영자 승인을 받는다.
- 기존 기능과 저장 키, 설치 경로, 백업 호환성을 유지한다. 데이터 변경은 원본 보존과 검증 가능한 복구 절차를 먼저 갖춘다.
- 실제 개인 백업, 사용자 프로필, 비밀키를 저장소·로그·테스트에 넣지 않는다. 외부 자료는 출처와 이용 조건을 확인한다.
- 변경에 따라 FEATURE_LIST.md, DATA_SCHEMA.md, TEST_PLAN.md와 해당 기능 문서를 갱신한다. 독립 암송 앱과 본 앱을 함께 검사한다.
- 운영판 롤백과 사용자 데이터 복구는 별개다. 기존 README의 main 반영 안내는 배포 승인으로 간주하지 않는다.

## Phase 2-C.1
공통 함수는 src/shared/common.js만 편집하고 node scripts/sync-common.cjs로 두 HTML을 갱신한다. 생성 구역을 직접 수정하지 않는다. node tests/common.cjs와 두 브라우저의 기본·확장 검사를 실행한다.

## Phase 2-C.2
저장 모듈은 src/storage/에서 수정하고 node scripts/sync-common.cjs로 두 앱을 동기화한다. node scripts/sync-common.cjs --check, node tests/common.cjs, node tests/storage.cjs와 TEST_PLAN.md의 기본·확장 브라우저 검사를 실행한다.

## Phase 2-C.3
암송 본문과 공통 계산은 src/memorize/에서 관리한다. HTML 생성 구역은 직접 수정하지 않는다. node scripts/sync-common.cjs와 --check 실행 후 기존 검사 및 두 브라우저의 node tests/memorize.cjs를 실행한다.
