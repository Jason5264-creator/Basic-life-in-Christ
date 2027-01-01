# Phase 2-A 재현 절차
Windows, Node.js 24.22.3, Playwright 1.62.1 및 설치된 Edge/Chrome 환경에서 저장소 루트를 사용한다. Playwright가 별도 위치라면 NODE_PATH에 해당 node_modules 경로를 지정한다. 사용자 브라우저 프로필 및 운영 주소를 사용하지 않는다.

```powershell
$env:BL_CHANNEL='msedge'
node tests/phase2a.cjs
$LASTEXITCODE
$env:BL_CHANNEL='chrome'
node tests/phase2a.cjs
$LASTEXITCODE
```

0은 모두 통과, 1은 예외 또는 기본 단언 실패, 2는 진단 항목에서 위험 재현이다. 2.3.249에서는 양쪽 모두 2이며 배포 합격 상태가 아니다. 매번 임시 브라우저와 임의 로컬 포트를 사용한다. 테스트용 접근점은 응답 메모리에만 존재한다.

1. 가상 v3 기록을 가져오고 재실행한다. 내보낸 JSON을 두 번째 빈 환경에서 복원하고 재실행한다. records, audios, photos, deleted, cal, gp.list, money.tx, 이름, 책갈피, 읽기, u61, m61, rv61, 메모, 필기, 성경 녹음 총 16개 표본을 대조한다. mv-cmp도 별도로 비교한다.
2. 잘못된 앱 식별자와 구버전 기록을 가져온 뒤 최신 기록이 유지돼야 한다.
3. 대상 환경에서 삭제 시각이 더 최신인 백업을 적용하고 성경 병합 함수에서 오류를 주입한다. 전체 복원 실패 시 원래 기록을 유지해야 한다. 수정 단계에는 첨부와 삭제 이력까지 비교한다.
4. ID 1001에 서로 다른 구절을 넣고 병합한다. 새 번호의 구절로 상태와 일정이 따라가야 한다.
5. 메인과 memo 워커의 활성화 및 제어권을 확인한다. 오프라인 재시작 후 온라인으로 돌아와 수동 업데이트를 실행한다. memo 캐시와 재차 오프라인 탐색이 모두 성공해야 한다.

추가 검증 대상은 과거 버전 백업, 파일 선택·다운로드 UI, 자료 ZIP, 저장 용량 부족 및 강제 종료, 실제 미디어 재생, 스타일러스, iOS·Android 실기기다. 미디어 표본은 3바이트 대용 데이터이며 재생 파일이 아니다. 오프라인은 앱 진입을 검사하고 모든 연구 자료의 다운로드 여부까지 보증하지 않는다.

## Phase 2-B
위 실행 명령은 동일하다. 수정 전 5건 재현은 Phase 2-A 원본 테스트 기준이며, 확장된 tests/phase2a.cjs는 수정 후 양쪽 종료 0이 합격 기준이다. verifyFailures는 사전 거부 4건, 저장 공간 오류와 기록 삭제 트랜잭션 취소, 복구 직후와 재시작 후 재출력 값, 정상 삭제 병합을 확인한다. verifyLegacy는 구 녹음 재시도와 기존 버전 충돌을 확인한다. 자세한 결과와 잔여 위험은 PHASE_2B.md를 참조한다.

## Phase 2-B.1
Phase 2-A·2-B 기본 검사는 BL_EXTRA=0, 확장 검사는 BL_EXTRA=1로 각각 실행한다. Node와 Playwright 외에 다음 Git 커밋 객체가 필요하다. d809bc5(2.3.244), 27c9658(2.3.247), 9d9abb0(2.3.249). 확장 검사는 해당 버전 HTML로 격리된 브라우저에서 가상 묵상을 직접 저장하고 백업 v3를 생성한다. Playwright 임시 프로필에만 가상 자료를 생성한다. 실사용 프로필 경로를 지정하지 않는다.

```powershell
foreach ($channel in @('chrome','msedge')) {
  $env:BL_CHANNEL = $channel
  foreach ($extra in @('0','1')) {
    $env:BL_EXTRA = $extra
    node tests/phase2a.cjs
    if ($LASTEXITCODE -ne 0) { throw "검사 실패 $channel / $extra" }
  }
}
```

합격 조건은 모든 실행의 종료 코드 0이다. 테스트에서만 로컬 HTML에 백업 함수와 다운로드 관찰 지점을 넣는다. 확장 검사는 최종 쓰기 직전 대기 지점에 도달한 뒤 해당 페이지의 렌더러를 강제 종료하고 임시 브라우저를 닫는다. 같은 프로필로 다시 열어 내보낸 시각을 제외한 백업 전체를 비교한다. 운영 사이트에서 이 절차를 실행하지 않는다.

## Phase 2-C.1
node scripts/sync-common.cjs --check로 원본 동기화를 확인한다. node tests/common.cjs는 로컬 기준 커밋 2bca5c84dfbf8bdef8407d5c0db86fc2e0f5d397의 이전 함수를 추출해 날짜 84조합과 표시 32건, 비교 문장 307쌍을 확인한다. Phase 2-B.1 명령으로 기본·확장 검사를 이어서 실행한다. 오프라인 연결 검사는 로컬 응답에서만 메인 앱 내부의 vcCmp를 노출하며 실제 앱에는 테스트 접근점을 추가하지 않는다.

## Phase 2-C.2
node tests/storage.cjs는 22f0ae6f153a19d9b37b1b5d89b2b66c4f661b58 커밋의 이전 코드와 새 모듈의 백업 결과를 비교한다. 시각을 고정한 가상 기록 2건, 복구 기록 제외, 버전 5조건, 잘못된 입력 8건을 검사한다. node tests/common.cjs는 DB로 이동한 함수 본문까지 합쳐 이전 복구 로직과 일치하는지 검사한다. Git 이력이 있는 로컬 개발 사본에서 실행한다. Phase 2-B.1의 Chrome·Edge 기본 및 확장 검사를 병행한다.

## Phase 2-C.3
Windows에서 BL_CHANNEL 환경 변수를 chrome과 msedge로 각각 지정하고 node tests/memorize.cjs를 실행한다. 이전 기준 Git 커밋 dbc172d5efd5ae2a8c200847038bcb8b45572c8b가 필요하다. 고정 시각에 구절 목록 전체, 카드 36조건, 복습 및 계획, 단어 표시, 기록 추가와 삭제를 앱별로 비교한다. 추가로 같은 격리 프로필에서 메인 → 독립 → 메인 순서로 다시 열어 사용자 구절·진도·묵상·일정 연결을 검사한다. 이 검사는 서비스 워커를 차단하고, 오프라인은 기존 기본 검사에서 별도로 확인한다.

## Phase 2-C.4
BL_CHANNEL=chrome 및 msedge에서 node tests/search.cjs로 9db073f와 비교. 한국어·영어 각각 주소 453, 검색 36, 음성 모의 15, 화면 5건 일치.

## Phase 2-C.5~8
동기화 --check, common, storage, search, phase2a 기본·확장, memorize를 실행한다.

## Phase 3 검토본
node tests/preview.cjs로 Chrome과 Edge에서 360, 768, 1280px 화면과 구절 선택, 기존 앱 이동 검사.

## Phase 4 검토본
BL_FILE에 생성한 검토 HTML 경로 지정 후 두 채널에서 node tests/preview.cjs 실행. 외부 네트워크 없이 본문과 대조 확인.

## Phase 5-A 검토본 안정화
tests/preview.cjs로 1초 WAV 재생과 결과 변경 시 재생 요소 제거, 메모 검색, 1200개 모의 기록 전체 순서 및 재검색 검증. 실제 마이크는 별도 확인한다.

## Phase 5-B 통합
tests/preview.cjs는 통합 index.html의 시작 화면, 오늘 화면 진입, WEB 대조와 닫기 및 별도 파일을 검사한다. 테스트 데이터는 별도 브라우저에 한정한다.

## QT 본문 안내줄
node tests/qt-bar.cjs로 Chrome 및 Edge에서 범위, 닫기, 이동, 새 기록 자동 채움, 기존 기록 보존 확인.

## QT 새로고침 복원
tests/qt-bar.cjs에서 실제 새로고침 전후 표시 및 닫기 확인.

## QT 세로 이어 읽기
BL_SCROLL=1 또는 0, BL_CHANNEL=chrome 또는 msedge로 node tests/qt-bar.cjs 실행. 세로 모드는 1절 위치, 새로고침, 같은 장 스크롤, 이전 장 이동까지 확인한다.

## v2.3.256 개선 검증
`node tests/improvements-256.cjs`로 스플래시 클릭 투과 방지, 왼쪽 정렬 헤더 및 달력 옆 다크 모드 전환 아이콘, 오늘 화면 상단 바 제거 및 설정 내 홈 화면 프리셋·순서·재시작 유지, 3개 앱 통합 다크 모드, 말씀 기록 화면 `✨ 묵상 도우미`(버튼 위치 · 본문 자동 불러오기 · 5단계 QT 기본 질문 · 질문 직접 수정/저장/초기화 · 내 묵상 메모 포함 · ESC 닫기), 달력/편집기/OAT·TO 나눔 공유, 신규 편집기 삭제 버튼 숨김, 저장 공간 최적화, 성경 찾기 자동 마이크 해제, AI 모달 아이콘, 원어 태그 정리, 모달 ESC 닫기, 수레바퀴·손글씨 접근성, 영문 i18n을 확인한다.

## v2.3.260~261 theWord 지도 · 도서 · 성경 더보기 원형 메뉴 · 영문 사전 검증
`node tests/theword-ext.cjs`로 합성 `.map.twm`(JPEG 내장 RVF + 트리 목차)과 `.gbk.twm`(구절 링크 포함 RVF/RTF + 트리 목차) 가져오기, 검색, 현재 책 관련 지도 추천, 확대/축소, 본문 성경 구절 팝업 점프, 백업 JSON 제외, 삭제 정리와 함께, 성경 하단 `더보기`(`#bWheelPop`) 4분할 원형 팝업(읽기표 · 찬송가 · 지도 · 도서 · 활성 배지 · ESC 닫기) 및 주석(`#mhPick`) · 도서(`#gbkView`) 영문 단어 영한사전 팝업(`#ekPop`) · 상단 `📖 사전` 토글을 검증한다.


