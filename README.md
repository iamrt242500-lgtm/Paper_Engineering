# Paper Engineering Monorepo

## How to run

1. `npm install`
2. `npm run build`
3. `npm run test`
4. Optional package-scoped builds: `npm run build:core`, `npm run build:vscode`
5. Open `packages/paper-vscode` in VS Code and run Extension Development Host (`F5`), then execute `Paper Engineering: Open Board`.
6. The webview now uses a typed message bridge (`REQ_*` / `CMD_*`) between extension and UI.
7. Raw View lists workspace files by top-level group and clicking a file refreshes the Preview panel.
8. Preview panel uses Monaco read-only mode and supports `Open in Editor`, `Reveal`, and `Load full` for large files.
9. `paper-core` now manages `.paper/graph.json` load/save and graph helper APIs with unit tests.
10. Feature View now reads `.paper/graph.json` and supports `Add file to node` persistence.
11. `.paper/state.json` now persists last view mode and last selected path for webview restore.
12. Relations tab now shows regex-based imports and `used_by` matches (with open-on-click behavior).
13. Indexing now publishes `PUSH_INDEX_STATUS` progress and shows `Indexing: xx%` in the status bar.
14. `paper.excludeGlobs` setting now controls listing/indexing excludes with safe fallback defaults.

## Packages

- `@paper/paper-core`: Pure TypeScript library built to `packages/paper-core/dist`.
- `paper-vscode`: VS Code extension package built to `packages/paper-vscode/out`.
- `paper-vscode/webview-ui`: React + Vite webview source built to `packages/paper-vscode/media`.

## PRD (English)

# Paper Engineering PRD (VS Code Extension Target, v0.2 Draft)

> This document is intended for GitHub publication.
> It reflects the latest design direction discussed, including the shift
> from file-browser UX to a structure-first Engineering Canvas model.

---

# 1. Product Overview

## 1.1 One-line Definition

Paper Engineering is a VS Code extension that provides a **structure-first engineering canvas** for codebases, enabling developers to visualize, organize, and understand their projects through **Feature-based nodes and relationships**, without modifying the underlying file structure.

---

# 2. Problem Statement

## 2.1 Current Limitations in IDEs

Traditional IDEs provide:
- File tree navigation
- Symbol search
- Text-based code exploration

However, they do **not provide structural cognition**:

- Files reflect storage structure, not responsibility structure
- Feature boundaries are implicit
- Dependency relationships are hidden
- Onboarding cost increases as codebase grows

---

# 3. Product Vision Shift (Important Update)

### Previous Direction (v0.1)
- Finder-style column navigation
- File list → Code preview workflow
- Structure derived but visually similar to file explorer

### Identified Problem
The UI felt like:
> "Enhanced file browser"

Instead of:
> "Engineering structure editor"

---

# 4. Updated Core Concept (v0.2 Direction)

Paper Engineering is **not a file viewer**.

It is:

> A structural engineering canvas for codebases.

The UI paradigm shifts from:

- Column-based file navigation ❌  
to  
- Node-based structural visualization ✅  

---

# 5. Core Principles

1. Code remains unchanged.
2. Structure exists as a separate metadata layer (`.paper/graph.json`).
3. Nodes represent conceptual boundaries (Feature, Entity, etc.).
4. Relationships are visible and editable.
5. The canvas is the primary interaction surface.

---

# 6. Primary UX Model (Updated)

## 6.1 Engineering Canvas (Main Surface)

- Full-screen draggable canvas
- Subtle dotted grid background
- Node cards displayed visually
- SVG curved edges representing relationships

### Node Card Structure

Each node includes:

- Icon + NodeType label
- Node title
- File count indicator
- Left input port
- Right output port
- Hover glow
- Selection highlight

Nodes are draggable.

---

## 6.2 Node Relationships

Relationships are visualized using:

- Bezier curved SVG lines
- Edge labels (imports / used_by / manual)
- Hover reveals relationship type
- No automatic spaghetti rendering (edge filtering supported later)

---

## 6.3 Node Inspector (Right Panel)

When a node is selected:

Panel displays:

### Metadata
- NodeType
- File count
- Last updated (future enhancement)

### Files
- List of member files
- Click opens preview
- "Open in Editor" button

### Relations
- Imports
- Used by
- Manual links

Removed:
- Execute Node button (not applicable to this domain)

---

## 6.4 Secondary Navigation (Optional Mode)

A collapsible sidebar may provide:
- Feature list
- Raw file grouping
- Search

However, the canvas is the primary interface.

---

# 7. Architecture

## 7.1 Monorepo Structure

```

packages/
paper-core/
paper-vscode/

```

## 7.2 paper-core

Responsibilities:

- Graph model
- Node/Edge definitions
- Load/save `.paper/graph.json`
- State persistence
- Auto classification logic
- Auto edge builder

Must remain UI-agnostic.

---

## 7.3 paper-vscode

Responsibilities:

- VS Code extension API integration
- File system access
- Workspace indexing
- Webview rendering
- Message bridge
- Settings management

---

# 8. Data Model

```ts
export type NodeType =
	| "App"
	| "Feature"
	| "Entity"
	| "Shared"
	| "Infra";

export interface PaperNode {
	id: string;
	title: string;
	type: NodeType;
	memberFiles: string[];
	position?: { x: number; y: number }; // NEW (canvas layout)
}

export interface PaperEdge {
	id: string;
	fromId: string;
	toId: string;
	relation: "imports" | "used_by" | "manual";
}

export interface PaperGraph {
	version: number;
	nodes: PaperNode[];
	edges: PaperEdge[];
}
```

---

# 9. 자동 노드/엣지 생성 (AI 보조 동작)

이는 새로 추가된 요구사항입니다.

VS Code에서 AI 도구가 파일을 생성하거나 수정할 때:

### 자동 분류

트리거:

* onDidCreateFiles
* onDidSaveTextDocument
* onDidRenameFiles

확장은 다음을 수행해야 합니다:

1. 파일 경로 분석
2. 파일 내용 분석(imports, 네이밍 패턴)
3. Feature 노드 제안 또는 자동 생성
4. 해당 노드에 파일 추가
5. import 관계 기반 엣지 생성

직접적인 AI 통합이 아니라 파일 변경 이벤트에 기반합니다.

---

# 10. 인덱싱 및 성능

* 비동기 백그라운드 인덱싱
* 파일 콘텐츠용 LRU 캐시
* 관계 엔트리 20–50개 제한 반환
* 설정에서 제외 패턴 옵션 제공

---

# 11. 설정

확장 설정:

* `paper.excludeGlobs`
* `paper.autoCreateFeatureNodes` (boolean)
* `paper.autoLinkImports` (boolean)

---

# 12. 비목표 (v0.2)

* 완전한 정적 호출 그래프
* 리팩터링 엔진
* 코드 실행 환경
* 런타임 워크플로 실행(n8n이 아님)

---

# 13. 마일스톤

## Phase 1

* 캔버스 렌더링
* 노드 드래깅
* 기본 인스펙터
* 수동 노드 생성

## Phase 2

* Import 기반 엣지 생성
* 파일 이벤트 기반 자동 분류
* 그래프 영속화

## Phase 3

* 엣지 필터링
* 미니맵
* 검색 통합
* 아키텍처 규칙 템플릿

---

# 14. 성공 지표

* 기능 경계 탐색 시간 감소
* 온보딩 시간 감소
* 반복 사용 빈도 주 3회 이상
* 그래프가 세션 간 안정적으로 유지됨

---

# 15. 장기 방향

* AST 기반 정확한 의존성 그래프
* 다중 IDE 지원
* 데스크톱 컴패니언 앱
* 협업 구조 편집

---

# 16. 요약

Paper Engineering은 다음에서:

"더 나은 파일 내비게이션"

으로부터:

"VS Code 내부 구조 중심 엔지니어링 캔버스"

로 진화합니다.

캔버스가 주요 표면입니다.
노드는 책임을 나타냅니다.
엣지는 의존성을 나타냅니다.
코드는 변경되지 않습니다.
구조는 명시적입니다.
AI 보조 생성이 워크플로를 강화합니다.

---

PRD v0.2 종료

---

# 9. Automatic Node & Edge Generation (AI-Assisted Behavior)

This is a newly added requirement.

When AI tools generate or modify files in VS Code:

### Automatic Classification

Triggered by:

* onDidCreateFiles
* onDidSaveTextDocument
* onDidRenameFiles

The extension should:

1. Analyze file path
2. Analyze file content (imports, naming patterns)
3. Suggest or auto-create Feature nodes
4. Add files to corresponding nodes
5. Create edges based on import relationships

This is based on file change events, not direct AI integration.

---

# 10. Indexing & Performance

* Non-blocking background indexing
* LRU cache for file content
* Max 20–50 relation entries returned
* Optional exclude patterns in settings

---

# 11. Configuration

Extension settings:

* `paper.excludeGlobs`
* `paper.autoCreateFeatureNodes` (boolean)
* `paper.autoLinkImports` (boolean)

---

# 12. Non-Goals (v0.2)

* Full static call graph
* Refactoring engine
* Code execution environment
* Runtime workflow execution (this is not n8n)

---

# 13. Milestones

## Phase 1

* Canvas rendering
* Node dragging
* Basic inspector
* Manual node creation

## Phase 2

* Import-based edge generation
* Auto classification on file events
* Graph persistence

## Phase 3

* Edge filtering
* Mini-map
* Search integration
* Architecture rule templates

---

# 14. Success Metrics

* Time to locate feature boundary reduced
* Onboarding time reduced
* Repeated usage frequency > 3 sessions/week
* Graph persists across sessions reliably

---

# 15. Long-Term Direction

* AST-based accurate dependency graph
* Multi-IDE support
* Desktop companion app
* Collaborative structure editing

---

# 16. Summary

Paper Engineering is evolving from:

"Better file navigation"

to:

"Structure-first engineering canvas inside VS Code."

The canvas is the primary surface.
Nodes represent responsibility.
Edges represent dependency.
Code remains unchanged.
Structure is explicit.
AI-assisted generation augments workflow.

---

End of PRD v0.2

## PRD (한국어)

# Paper Engineering PRD (VS Code 확장 대상, v0.2 초안)

> 이 문서는 GitHub 공개를 목적으로 작성되었습니다.
> 파일 브라우저 UX에서 구조 중심 Engineering Canvas 모델로 전환하는 최신 방향을 반영합니다.

---

# 1. 제품 개요

## 1.1 한 줄 정의

Paper Engineering은 코드베이스를 **구조 중심 엔지니어링 캔버스**로 제공하는 VS Code 확장입니다. **Feature 기반 노드와 관계**를 통해 프로젝트를 시각화·정리·이해할 수 있게 하며, **기존 파일 구조는 변경하지 않습니다**.

---

# 2. 문제 정의

## 2.1 기존 IDE의 한계

전통적인 IDE는 다음을 제공합니다:
- 파일 트리 탐색
- 심볼 검색
- 텍스트 기반 코드 탐색

하지만 **구조적 인지**를 제공하지 못합니다:

- 파일은 저장 구조를 반영할 뿐 책임 구조를 반영하지 않음
- 기능 경계가 암묵적임
- 의존 관계가 숨겨짐
- 코드베이스가 커질수록 온보딩 비용 증가

---

# 3. 제품 비전 전환 (중요 업데이트)

### 이전 방향 (v0.1)
- Finder 스타일 컬럼 내비게이션
- 파일 리스트 → 코드 미리보기 흐름
- 구조를 파생하지만 파일 탐색기와 유사한 UI

### 확인된 문제
UI가 다음처럼 느껴졌습니다:
> "향상된 파일 브라우저"

대신 목표는:
> "엔지니어링 구조 편집기"

---

# 4. 업데이트된 핵심 개념 (v0.2 방향)

Paper Engineering은 **파일 뷰어가 아닙니다**.

이는 다음과 같습니다:

> 코드베이스를 위한 구조적 엔지니어링 캔버스

UI 패러다임은 다음과 같이 전환됩니다:

- 컬럼 기반 파일 내비게이션 ❌  
에서  
- 노드 기반 구조 시각화 ✅  

---

# 5. 핵심 원칙

1. 코드는 변경하지 않습니다.
2. 구조는 별도의 메타데이터 레이어(`.paper/graph.json`)에 존재합니다.
3. 노드는 개념적 경계(Feature, Entity 등)를 나타냅니다.
4. 관계는 시각화되고 편집 가능합니다.
5. 캔버스가 주요 상호작용 표면입니다.

---

# 6. 주요 UX 모델 (업데이트됨)

## 6.1 엔지니어링 캔버스 (메인 화면)

- 전체 화면 드래그 가능한 캔버스
- 은은한 점선 그리드 배경
- 시각적으로 표시되는 노드 카드
- 관계를 나타내는 SVG 곡선 엣지

### 노드 카드 구조

각 노드는 다음을 포함합니다:

- 아이콘 + NodeType 라벨
- 노드 제목
- 파일 수 표시
- 좌측 입력 포트
- 우측 출력 포트
- 호버 글로우
- 선택 하이라이트

노드는 드래그 가능합니다.

---

## 6.2 노드 관계

관계는 다음으로 시각화됩니다:

- 베지어 곡선 SVG 라인
- 엣지 라벨(imports / used_by / manual)
- 호버 시 관계 유형 표시
- 자동 스파게티 렌더링 없음(추후 엣지 필터링 지원)

---

## 6.3 노드 인스펙터 (우측 패널)

노드가 선택되면 패널에 다음이 표시됩니다:

### 메타데이터
- NodeType
- 파일 수
- 마지막 업데이트(향후 개선)

### 파일
- 멤버 파일 목록
- 클릭 시 미리보기 열림
- "편집기에서 열기" 버튼

### 관계
- Imports
- Used by
- 수동 링크

제거됨:
- 노드 실행 버튼(이 도메인에 해당 없음)

---

## 6.4 보조 내비게이션 (선택 모드)

접을 수 있는 사이드바는 다음을 제공할 수 있습니다:
- Feature 목록
- Raw 파일 그룹
- 검색

하지만 캔버스가 기본 인터페이스입니다.

---

# 7. 아키텍처

## 7.1 모노레포 구조

```

packages/
paper-core/
paper-vscode/

```

## 7.2 paper-core

책임:

- 그래프 모델
- 노드/엣지 정의
- `.paper/graph.json` 로드/저장
- 상태 영속화
- 자동 분류 로직
- 자동 엣지 빌더

UI 비의존성을 유지해야 합니다.

---

## 7.3 paper-vscode

책임:

- VS Code 확장 API 통합
- 파일 시스템 접근
- 워크스페이스 인덱싱
- Webview 렌더링
- 메시지 브리지
- 설정 관리

---

# 8. 데이터 모델

```ts
export type NodeType =
	| "App"
	| "Feature"
	| "Entity"
	| "Shared"
	| "Infra";

export interface PaperNode {
	id: string;
	title: string;
	type: NodeType;
	memberFiles: string[];
	position?: { x: number; y: number }; // NEW (캔버스 레이아웃)
}

export interface PaperEdge {
	id: string;
	fromId: string;
	toId: string;
	relation: "imports" | "used_by" | "manual";
}

export interface PaperGraph {
	version: number;
	nodes: PaperNode[];
	edges: PaperEdge[];
}
```

---

# 9. 자동 노드/엣지 생성 (AI 보조 동작)

이는 새로 추가된 요구사항입니다.

VS Code에서 AI 도구가 파일을 생성하거나 수정할 때:

### 자동 분류

트리거:

* onDidCreateFiles
* onDidSaveTextDocument
* onDidRenameFiles

확장은 다음을 수행해야 합니다:

1. 파일 경로 분석
2. 파일 내용 분석(imports, 네이밍 패턴)
3. Feature 노드 제안 또는 자동 생성
4. 해당 노드에 파일 추가
5. import 관계 기반 엣지 생성

직접적인 AI 통합이 아니라 파일 변경 이벤트에 기반합니다.

---

# 10. 인덱싱 및 성능

* 비동기 백그라운드 인덱싱
* 파일 콘텐츠용 LRU 캐시
* 관계 엔트리 20–50개 제한 반환
* 설정에서 제외 패턴 옵션 제공

---

# 11. 설정

확장 설정:

* `paper.excludeGlobs`
* `paper.autoCreateFeatureNodes` (boolean)
* `paper.autoLinkImports` (boolean)

---

# 12. 비목표 (v0.2)

* 완전한 정적 호출 그래프
* 리팩터링 엔진
* 코드 실행 환경
* 런타임 워크플로 실행(n8n이 아님)

---

# 13. 마일스톤

## Phase 1

* 캔버스 렌더링
* 노드 드래깅
* 기본 인스펙터
* 수동 노드 생성

## Phase 2

* Import 기반 엣지 생성
* 파일 이벤트 기반 자동 분류
* 그래프 영속화

## Phase 3

* 엣지 필터링
* 미니맵
* 검색 통합
* 아키텍처 규칙 템플릿

---

# 14. 성공 지표

* 기능 경계 탐색 시간 감소
* 온보딩 시간 감소
* 반복 사용 빈도 주 3회 이상
* 그래프가 세션 간 안정적으로 유지됨

---

# 15. 장기 방향

* AST 기반 정확한 의존성 그래프
* 다중 IDE 지원
* 데스크톱 컴패니언 앱
* 협업 구조 편집

---

# 16. 요약

Paper Engineering은 다음에서:

"더 나은 파일 내비게이션"

으로부터:

"VS Code 내부 구조 중심 엔지니어링 캔버스"

로 진화합니다.

캔버스가 주요 표면입니다.
노드는 책임을 나타냅니다.
엣지는 의존성을 나타냅니다.
코드는 변경되지 않습니다.
구조는 명시적입니다.
AI 보조 생성이 워크플로를 강화합니다.

---

PRD v0.2 종료
