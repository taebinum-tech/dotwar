# OFOA GitHub Pages 배포 가이드

대상 저장소는 `taebinum-tech/dotwar`이며 공개 경로는 `https://taebinum-tech.github.io/dotwar/`입니다. 이 릴리스는 로컬에서 검수했습니다.

## 로컬에서 확인

1. ZIP을 별도 디렉터리에 풉니다. `index.html`과 `.nojekyll`이 같은 디렉터리에 있어야 합니다.
2. 그 디렉터리에서 `python -m http.server 8000`을 실행하고 브라우저에서 `http://localhost:8000/`을 엽니다.
3. 저장소 루트에서 3D 월드로 이동하는지 확인합니다. **병력 현황**을 열고 닫아 3D 월드로 돌아갈 수 있는지 확인합니다.
4. 실제 명부가 있는 경우 별도 검사용 복사본에서 아래 명부 반영 절차를 수행한 뒤 검색, 병사 이동 및 영토를 확인합니다.

## 공용 명부 반영

- `soldier-manager/`의 JSON 내보내기 결과를 검토하고 공개 가능한 계정 데이터만 `data/soldiers.json`에 저장합니다. 첨부 원본의 공개 명부와 같이 이 릴리스는 빈 명부를 포함합니다. 기존 운영 명부가 있다면 업로드 전에 해당 명부를 반영하세요.
- 기존 관리 화면의 로컬 등록 데이터는 브라우저에 저장됩니다. GitHub Pages의 방문자에게 보여 주려면 위 JSON을 배포 소스에 반영해야 합니다. 백업이 필요하면 관리 화면의 내보내기를 사용합니다.
- 인구가 감소해도 확장된 영토를 유지하려면 `data/world.json`의 `developedPopulation`을 유지해 온 최대 생존 인구로 기록합니다. 현재 기본값은 0입니다. 한 청크의 기준 생존 인구는 8명입니다.

## 기존 URL에서 게시

1. 현재 배포 커밋을 기록하고, 최종 ZIP 파일을 별도 검토 브랜치에서 기존 저장소에 적용합니다. ZIP 자체 대신 압축을 푼 파일들을 저장소 루트에 배치합니다. `index.html`, `.nojekyll`, `world3d/`, `world/`, `data/`, `assets/`, `dashboard/`, `character-lab/`, `soldier-manager/`를 확인합니다.
2. 실제 반영을 결정한 뒤 기존 GitHub Pages 게시 브랜치에 병합합니다. 저장소의 **Settings → Pages**에서 기존 배포 방식이 **Deploy from a branch**이면 현재 사용 중인 브랜치와 `/(root)`를 확인합니다. 기존에 별도 GitHub Actions 게시 워크플로를 쓰는 경우에는 해당 워크플로가 이 프로젝트 루트의 파일을 게시하는지 확인합니다.
3. GitHub **Actions**에서 Pages 배포 완료를 확인하고 기존 URL에서 3D 월드와 병력 현황 팝업을 검수합니다. `/dotwar/dashboard/`, `/dotwar/soldier-manager/`, `/dotwar/character-lab/` 경로도 확인합니다.
4. 복구가 필요하면 해당 릴리스 변경을 되돌리는 커밋을 게시 브랜치에 반영한 뒤 Pages 배포와 기존 화면 복귀를 확인합니다.

[GitHub Docs — Publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Phase 4.10 3D 릴리스

GitHub Pages에서 `main`의 `/ (root)`를 게시하므로 병합하면 실제 사이트가 배포됩니다. 운영 3D 주소는 `https://taebinum-tech.github.io/dotwar/world3d/`입니다.

1. `phase-4-3d`의 검수 커밋을 `/dotwar/` 하위 경로에 올립니다. 공개 진입 주소에서 3D 월드가 열리는지 확인합니다. 병력 현황 팝업, 병사 관리자, 캐릭터 연구소를 각각 엽니다.
2. iPhone Safari와 Android Chrome의 실제 기기에서 각각 3D 로딩, 한 손가락 회전, 두 손가락 확대, 카메라 추적을 확인합니다. 일반 탭과 관리자 링크를 연 탭을 구분해서 스튜디오 표시를 확인합니다. 최소 5초 동안 9:16으로 녹화하고 카메라 롤이나 파일 앱에서 실제 재생과 내보내기를 확인합니다.
3. 운영 키는 스테이징 키와 분리합니다. 관리자가 사이트 폴더 밖에 비공개 키를 보관하고, 생성한 공개 JWK `world3d/studio-key.json`만 승인된 릴리스에 포함합니다. Git에서 이 파일은 기본적으로 무시되므로 운영 공개 키가 준비된 경우에만 명시적으로 스테이징합니다. 링크 발급과 운영 키 교체 절차는 [3D 관리자 안내](../world3d/README.md)에 있습니다.
4. 배포 직전 `main` 커밋을 기록하고, 승인된 개발 브랜치를 병합 커밋으로 반영합니다. Pages 빌드가 성공하면 `/dotwar/`가 `/dotwar/world3d/`로 이어지는지 확인합니다. 운영 호스트용 관리자 링크로 촬영 모드가 열리는지도 확인합니다.
5. 롤백은 릴리스 병합 커밋을 `git revert -m 1 <병합-커밋>`으로 되돌리는 커밋을 사용합니다. Pages 빌드가 완료되면 배포 전 운영 월드와 대시보드가 복구됐는지 확인합니다.
