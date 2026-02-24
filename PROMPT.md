# Paper Engineering(VS Code extension) — Codex용 작업 기반 구현 프롬프트

## 전역 컨텍스트(먼저 읽기)
당신은 "Paper Engineering"(PRD v0.1)이라는 VS Code extension 제품을 구현하고 있습니다.
UI는 이미 Stitch를 사용해 생성되었고, 아래 파일로 저장소에 커밋되어 있습니다.
- `packages/paper-vscode/webview-ui/stitch/index.html`
- `packages/paper-vscode/webview-ui/stitch/styles.css` (또는 임베디드 CSS)
- `packages/paper-vscode/webview-ui/stitch/screenshot.png` (참고 이미지)
당신의 작업은 Stitch HTML/CSS 구조를 최대한 재사용하여 실제 extension과 웹뷰 앱을 구축하는 것입니다.
UI를 재설계하지 마세요. 클래스명과 레이아웃은 일관되게 유지하되, 시각적 결과를 보존하는 범위에서 React 컴포넌트로 리팩터링할 수 있습니다.

제약 조건:
- TypeScript 코드베이스.
- `packages/paper-core`(순수 TS)와 `packages/paper-vscode`(VS Code extension + 웹뷰)로 구성된 모노레포.
- 웹뷰 UI는 React + Vite(권장)와 읽기 전용 미리보기를 위한 Monaco 에디터 사용.
- v0.1에서는 네트워크 호출 없음.
- 메타데이터는 워크스페이스 루트의 `.paper/graph.json` 및 `.paper/state.json`에 저장.
- 견고한 에러 처리 제공; extension 호스트가 절대 크래시되지 않게 할 것.

산출물 스타일:
- 각 작업마다: 완전히 구현하고, 파일 경로를 포함하며, 빌드가 되는지 보장.
- 적절한 경우 최소 단위 테스트 추가(paper-core).
- 진행하면서 `README.md`에 짧은 "실행 방법(How to run)" 노트 추가.

---

## TASK T1 — 모노레포 스캐폴딩(workspaces) + 기본 툴링
다음 구조의 모노레포를 구현하세요.

- `packages/*`를 대상으로 하는 workspaces가 포함된 루트 `package.json`
- `packages/paper-core`: 순수 TS 라이브러리(`dist/`로 빌드)
- `packages/paper-vscode`: VS Code extension 패키지(`out/`으로 빌드), 웹뷰 앱 빌드 출력 포함

승인 기준:
- 저장소 루트에서 `npm install`이 동작.
- `npm run build`가 두 패키지를 모두 빌드.
- `npm run test`가 최소한 paper-core 테스트를 실행(최소 구성 가능).
- 기존에 TS config와 eslint/prettier가 있으면 일관되게 사용, 없으면 최소 구성 추가.

생성/수정 파일:
- `/package.json`, `/tsconfig.base.json`, `/packages/paper-core/package.json`, `/packages/paper-core/tsconfig.json`
- `/packages/paper-vscode/package.json`, `/packages/paper-vscode/tsconfig.json`
- 필요한 모든 빌드 스크립트.

---

## TASK T2 — VS Code extension에서 Webview 열기 및 웹 앱 로드
extension 진입점을 구현하세요.
- 명령어: `paper.openBoard`
- 실행 시: 제목이 "Paper Engineering"인 `WebviewPanel` 열기
- 웹뷰는 빌드된 React 웹뷰 번들을 로드해야 함(런타임에 원본 stitch html을 직접 로드하지 않음. 단, stitch는 React 내부 템플릿으로 사용 가능)

승인 기준:
- extension을 실행(F5)하면 보드를 열 수 있음.
- 웹뷰에 Stitch 기반 UI가 표시됨(처음에는 정적이어도 됨).
- Extension Host 콘솔에 에러 없음.

생성/수정 파일:
- `packages/paper-vscode/src/extension.ts`
- `packages/paper-vscode/package.json`의 contributes.commands
- `packages/paper-vscode/src/webview/getWebviewHtml.ts` (헬퍼)

---

## TASK T3 — Stitch HTML/CSS를 재사용하는 Webview UI 프로젝트(React + Vite)
`packages/paper-vscode/webview-ui`를 Vite React 프로젝트로 만드세요.
Stitch HTML을 구조를 유지하며 React로 마이그레이션하세요.
- 컴포넌트: `ColumnExplorer`, `PreviewPanel`, `RelationsPanel`, `TopBar`, `StatusBar`
- Stitch의 CSS 클래스와 레이아웃을 최대한 보존.

승인 기준:
- `npm run build:webview`가 `packages/paper-vscode/media/`(또는 설정된 폴더)에 정적 에셋 생성.
- extension 웹뷰가 해당 에셋을 `webview.asWebviewUri`로 올바르게 로드.
- UI가 스크린샷과 대략적으로 일치.

파일:
- `packages/paper-vscode/webview-ui/*`
- `packages/paper-vscode/media/*` (빌드 출력)
- extension HTML 로더를 이에 맞게 업데이트.

---

## TASK T4 — 메시지 프로토콜(타입 포함) 정의 및 요청/응답 플로우 구현
extension과 웹뷰 양쪽에서 사용하는 타입 안전 프로토콜을 만드세요.
- `REQ_LIST_WORKSPACE_FILES`
- `REQ_FILE_CONTENT`
- `REQ_RELATIONS`
- `REQ_LOAD_GRAPH`
- `REQ_SAVE_GRAPH`
- `REQ_LOAD_STATE`
- `REQ_SAVE_STATE`
- `CMD_OPEN_IN_EDITOR`
- `CMD_REVEAL_IN_EXPLORER`

승인 기준:
- 웹뷰가 요청을 보내고 응답을 안정적으로 받을 수 있음.
- 요청 `id` 상관관계(correlation) 포함.
- 타임아웃(웹뷰 측)과 에러(extension 측 에러 페이로드 반환) 처리.

파일:
- `packages/paper-vscode/src/shared/protocol.ts`
- `packages/paper-vscode/src/bridge/webviewBridge.ts` (extension 측)
- `packages/paper-vscode/webview-ui/src/bridge/extensionBridge.ts` (웹뷰 측)

---

## TASK T5 — Raw View: Column Explorer에 워크스페이스 파일 목록 표시
다음을 보여주는 “Raw View”를 구현하세요.
- Column1: View (Feature / Raw)
- Column2: 단순화된 그룹(예: 최상위 폴더 또는 파일 타입 그룹)
- Column3: 파일 목록
오른쪽 미리보기에서 파일을 클릭하면 로드되도록 하세요.

구현 가이드:
- extension에서 `vscode.workspace.findFiles`로 파일을 열거하고 excludes를 준수(`node_modules`, `.git` 기본).
- 워크스페이스 상대 경로를 반환.
- 웹뷰는 컬럼 UI에 렌더링.

승인 기준:
- Raw view에 파일이 표시되고 사용 가능.
- 파일 클릭 시 미리보기 로드 트리거.

파일:
- extension: `packages/paper-vscode/src/core/workspaceFiles.ts`
- 웹뷰: `packages/paper-vscode/webview-ui/src/features/rawView/*`

---

## TASK T6 — Preview Panel: Monaco 읽기 전용 미리보기 + "Open in Editor"
미리보기 동작을 구현하세요.
- 파일 클릭 시 프로토콜 `REQ_FILE_CONTENT`로 내용 로드.
- Monaco 읽기 전용으로 표시.
- 버튼:
  - Open in Editor(VS Code 에디터에서 파일 열기, 선택적으로 특정 라인)
  - Reveal(탐색기에서 표시)

성능:
- extension 측에 파일 내용 LRU 캐시 추가(예: 최대 20개 파일).
- 큰 파일(>1MB)은 처음에 앞부분 N줄만 반환하고 "Load full" 액션 제공.

승인 기준:
- 미리보기가 빠르게 갱신되고 UI가 멈추지 않음.
- Open in Editor 동작.

파일:
- `packages/paper-vscode/webview-ui/src/components/PreviewPanel.tsx`
- `packages/paper-vscode/src/core/fileContent.ts`

---

## TASK T7 — paper-core: 그래프 스키마 + `.paper/graph.json` 로드/저장
`paper-core`를 구현하세요.
- 타입: NodeType(App/Feature/Entity/Shared/Infra), PaperNode, PaperEdge, PaperGraph
- `.paper/graph.json`에서 그래프 로드/저장
- 스키마 버전 검증 및 기본값 제공
- 헬퍼 API 제공:
  - `getNodesByType(type)`
  - `getNodeMembers(nodeId)`
  - `upsertNode`, `removeNode`, `addMemberFile`, `removeMemberFile`
  - `addEdge`, `removeEdge`

승인 기준:
- 로드/저장 및 기본 연산에 대한 단위 테스트.
- 파일이 없을 때도 우아하게 처리: 기본 빈 그래프 생성.

파일:
- `packages/paper-core/src/*`
- `packages/paper-core/test/*`

---

## TASK T8 — Feature View: `.paper/graph.json` 기반 Column Explorer
Feature View 컬럼을 구현하세요.
- Column2: NodeType(Feature/Entity/Shared/App/Infra)
- Column3: 선택된 타입의 노드
- Column4: 선택된 노드의 파일(memberFiles)
- 파일 클릭 시 미리보기 로드(T6 재사용)

또한 최소 편집 기능 구현:
- Column4: "Add file to node" 버튼(단순 구현 가능: Raw view의 현재 선택 파일 추가 또는 quick pick 사용)
- 그래프를 `.paper/graph.json`에 다시 저장

승인 기준:
- 빈 그래프에서도 Feature view가 동작(빈 상태 표시).
- Add file to node가 동작하고 영속화됨.

파일:
- 웹뷰: `packages/paper-vscode/webview-ui/src/features/featureView/*`
- extension: paper-core를 사용해 그래프 로드/저장.

---

## TASK T9 — paper-core + extension: 상태 영속화 `.paper/state.json`
상태를 구현하세요.
- 마지막 뷰 모드(Feature/Raw)
- 마지막 선택 경로(NodeType, nodeId, filePath)
- 선택적 UI 설정(컬럼 너비)

승인 기준:
- 웹뷰를 다시 열면 상태가 복원됨.
- 상태 파일이 없어도 우아하게 처리.

파일:
- `packages/paper-core/src/state/*` (또는 원하면 paper-vscode에 둘 수 있지만 로직 재사용 가능하게 유지)
- `packages/paper-vscode/src/core/paperState.ts`

---

## TASK T10 — Relations: imports 추출(경량)
파일의 `imports` 관계를 구현하세요.
- TS/JS, Python, Java/Kotlin에 대해 MVP 수준의 정규식 파싱.
- 해결 가능한 경우, 해석된 문자열(raw import target) 목록과 가능한 파일 경로를 best-effort로 반환.
- UI의 Relations 탭(Imports 섹션)에 목록 표시.
- 항목 클릭 시 해결 가능하면 해당 파일 열기 시도.

승인 기준:
- 최소 TS/JS에서는 동작.
- 알 수 없는 언어에서도 크래시하지 않음.

파일:
- `packages/paper-vscode/src/core/relations/imports.ts`
- `packages/paper-vscode/webview-ui/src/components/RelationsPanel.tsx`

---

## TASK T11 — Relations: ripgrep 기반 used_by
used-by를 구현하세요.
- `vscode.workspace.findTextInFiles` 사용 또는 가능하면 ripgrep 실행(이식성을 위해 내장 API 우선).
- 파일 basename 또는 exported symbol 휴리스틱으로 검색(MVP에서는 file stem 검색 가능).
- 결과는 20~50개로 제한.
- UI에 Used by 목록 표시, 항목 클릭 시 매치 위치(라인)로 파일 열기.

승인 기준:
- 중간 규모 저장소에서 멈춤 없이 동작.
- 새 파일 클릭 시 이전 검색 취소(debounce + cancellation token).

파일:
- `packages/paper-vscode/src/core/relations/usedBy.ts`
- RelationsPanel UI 통합.

---

## TASK T12 — 인덱싱 + 캐싱 + 진행률 표시기
인덱싱 파이프라인을 구현하세요.
- 웹뷰 오픈 시: 워크스페이스 파일 수 집계와 기본 언어 감지 인덱싱 시작.
- 진행 상태를 웹뷰로 푸시(`PUSH_INDEX_STATUS`).
- 관계 결과 캐시(LRU).

승인 기준:
- 상태 바에 “Indexing: xx%” 표시.
- 인덱싱이 UI를 막지 않음.

파일:
- `packages/paper-vscode/src/core/indexer.ts`
- `packages/paper-vscode/webview-ui/src/components/StatusBar.tsx`

---

## TASK T13 — 설정: exclude 패턴 + 안전한 기본값
extension 설정을 추가하세요.
- `paper.excludeGlobs` (glob 패턴 배열)
기본값 포함:
- `**/node_modules/**`, `**/.git/**`, `**/dist/**`, `**/build/**`
워크스페이스 파일 목록과 인덱싱에 적용하세요.

승인 기준:
- 설정 변경 후 새로고침하면 목록에 반영됨.
- 사용자가 잘못된 glob를 설정해도 안전하게 처리.

파일:
- `packages/paper-vscode/package.json`의 contributes.configuration
- `packages/paper-vscode/src/core/config.ts`

---

## TASK T14 — 패키징 + README
마켓플레이스 배포 수준 품질로 준비하세요.
- activationEvents에 명령어가 포함되어 있는지 확인.
- README 추가:
  - 기능 설명
  - 실행 방법
  - `.paper` 동작 방식
  - 알려진 제한 사항(v0.1)
- 기본 아이콘 추가(플레이스홀더 가능).

승인 기준:
- `vsce package`(또는 동등한 방식) 동작.
- extension 매니페스트에 누락 필드 없음.

파일:
- `packages/paper-vscode/README.md`
- `packages/paper-vscode/package.json` 메타데이터

---

## 최종 지시
작업을 순차적으로 구현하세요. 각 작업 후:
- 프로젝트가 계속 빌드되는지 확인.
- 무엇이 변경되었고 어떻게 테스트하는지에 대한 간단한 노트 포함.
- UI를 재설계하지 말고, Stitch 생성 레이아웃과 클래스를 유지하세요.
