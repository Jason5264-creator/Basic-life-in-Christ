# 구조와 변경 영향
기준은 2.3.249, Git 9d9abb0df699c2d461c5560eb441239d114a8992이다. 로컬 태그 baseline/2.3.249에서 원본을 확인한다. 작업 중인 파일을 덮어쓰지 않고 git worktree add --detach ../reference-249 baseline/2.3.249 로 별도 비교본을 만들 수 있다.

- index.html의 HUB가 화면, 언어, 마이크, 업데이트를 연결한다. HUB.note가 기록과 통합 백업을 담당하고 HUB.bible 및 HUB.memo에 각 영역의 내보내기와 병합을 요청한다.
- 성경 엔진은 내장 개역한글을 해제한다. WEB, KJV 및 연구 자료는 bible/에서 읽는다. lib/는 압축 및 SQLite 파일 해석을 지원한다.
- memo/index.html은 별도 사본이다. 동일 출처에서 저장 키를 공유한다. 설치 범위가 달라도 Cache Storage는 공유하므로 두 서비스 워커와 HUB.applyUpdate를 함께 검증한다.
- version.json과 HUB.version은 일치해야 한다. .github/workflows의 정기 작업은 Python으로 읽기표를 갱신하고 변경 시 푸시한다. 이 작업은 Phase 2-A에서 수정하거나 실행하지 않는다.
- tests/phase2a.cjs는 로컬 응답에만 비공개 함수 접근점을 추가한다. 실행 앱 파일, 워커, 매니페스트와 데이터 스키마는 그대로 둔다.

## Phase 2-B
일반 복원은 validateRestore → restoreFile → HUB.writeBatch로 이어진다. 성경과 암송 모듈은 가져온 변경을 state에 준비한다. 성경 kv와 설정을 적용한 후 basic-note 트랜잭션을 확정한다. 오류 복구는 메모리 기반이며 브라우저 강제 종료 후에는 유지되지 않는다. 서비스 워커는 basic-life-v숫자 캐시만 정리하며 현재 메인 캐시 이름을 변경할 때 HUB.applyUpdate도 함께 검토한다.

## Phase 2-B.1
메인과 독립 암송 앱의 BLRestore는 최초 오프라인 구동도 가능하도록 양쪽 HTML에 같은 내용을 포함한다. tests/phase2b1.cjs가 두 복사본의 일치를 검사한다. 일반 JSON과 자료 ZIP, 두 화면의 암송 텍스트 복원이 같은 저장 절차를 따른다. Web Locks 사용 가능 시 basic-life-restore 이름으로 복원과 시작 시 복구를 직렬화한다. 기존 편집 탭 전체를 잠그는 장치는 아니다.

복원 전 이전 성경 kv 값과 바꿀 설정을 먼저 보관한다. 성경 자료와 설정을 적용한 뒤 마지막 basic-note 쓰기에서 기록과 첨부 변경, 복구 정보 삭제를 같이 확정한다. 정상 종료 전 오류가 나면 이전 값을 복원한다. 재시작 시 미완료 기록이 있으면 같은 복구를 다시 시도하고 앱을 새로 읽는다. 복구 실패 시 편집을 차단한다. 이전 버전으로 돌아가기 전에 반드시 새 버전에서 미완료 복구를 마친다.

## Phase 2-C.1
src/shared/common.js의 BLCommon은 날짜, 출력 문자열, 인식된 암송 문장 비교를 담당한다. 사용자 저장소나 DOM에 접근하지 않는다. scripts/sync-common.cjs가 두 앱의 시작 스크립트에 원본을 삽입한다. 추가 요청 없이 기존 HTML 하나만으로도 실행된다. 공통 코드 원본과 생성 구역이 다르면 브라우저 테스트를 중단한다. 저장 및 복구 모듈 분리는 다음 단계다.
