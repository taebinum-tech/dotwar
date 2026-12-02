# GitHub Pages 배포 가이드

대상 저장소는 `taebinum-tech/dotwar`이며 공개 경로는 `https://taebinum-tech.github.io/dotwar/`입니다. 이 릴리스는 로컬에서 검수했습니다.

## 로컬에서 확인

1. ZIP을 별도 디렉터리에 풉니다. `index.html`과 `.nojekyll`이 같은 디렉터리에 있어야 합니다.
2. 그 디렉터리에서 `python -m http.server 8000`을 실행하고 브라우저에서 `http://localhost:8000/`을 엽니다.
3. 새 브라우저 프로필에서 첫 방문 팝업을 닫고 새로고침합니다. **병력 현황** 버튼으로 다시 열 수 있는지 확인합니다.
4. 실제 명부가 있는 경우 별도 검사용 복사본에서 아래 명부 반영 절차를 수행한 뒤 검색, 병사 이동 및 영토를 확인합니다.

## 공용 명부 반영

- `soldier-manager/`의 JSON 내보내기 결과를 검토하고 공개 가능한 계정 데이터만 `data/soldiers.json`에 저장합니다. 첨부 원본의 공개 명부와 같이 이 릴리스는 빈 명부를 포함합니다. 기존 운영 명부가 있다면 업로드 전에 해당 명부를 반영하세요.
- 기존 관리 화면의 로컬 등록 데이터는 브라우저에 저장됩니다. GitHub Pages의 방문자에게 보여 주려면 위 JSON을 배포 소스에 반영해야 합니다. 백업이 필요하면 관리 화면의 내보내기를 사용합니다.
- 인구가 감소해도 확장된 영토를 유지하려면 `data/world.json`의 `developedPopulation`을 유지해 온 최대 생존 인구로 기록합니다. 현재 기본값은 0입니다. 한 청크의 기준 생존 인구는 8명입니다.

## 기존 URL에서 게시

1. 현재 배포 커밋을 기록하고, 최종 ZIP 파일을 별도 검토 브랜치에서 기존 저장소에 적용합니다. ZIP 자체 대신 압축을 푼 파일들을 저장소 루트에 배치합니다. `index.html`, `.nojekyll`, `world/`, `data/`, `assets/`, `dashboard/`, `character-lab/`, `soldier-manager/`를 확인합니다.
2. 실제 반영을 결정한 뒤 기존 GitHub Pages 게시 브랜치에 병합합니다. 저장소의 **Settings → Pages**에서 기존 배포 방식이 **Deploy from a branch**이면 현재 사용 중인 브랜치와 `/(root)`를 확인합니다. 기존에 별도 GitHub Actions 게시 워크플로를 쓰는 경우에는 해당 워크플로가 이 프로젝트 루트의 파일을 게시하는지 확인합니다.
3. GitHub **Actions**에서 Pages 배포 완료를 확인하고 기존 URL에서 마을·팝업을 검수합니다. `/dotwar/dashboard/`, `/dotwar/soldier-manager/`, `/dotwar/character-lab/` 경로도 확인합니다.
4. 복구가 필요하면 해당 릴리스 변경을 되돌리는 커밋을 게시 브랜치에 반영한 뒤 Pages 배포와 기존 화면 복귀를 확인합니다.

[GitHub Docs — Publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
