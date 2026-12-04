# DOT WAR 3D

정적 웹 서버에서 저장소 루트를 열면 `/world3d/`로 이동합니다. 3D 월드에는 WebGL 2가 필요합니다. Three.js r170 및 OrbitControls는 MIT 라이선스와 함께 로컬에 포함되어 있습니다.

공개 명부는 기존 `data/soldiers.json`을 사용합니다. 방문자는 **내 인스타 ID 찾기**에 공개 명부의 인스타그램 계정을 입력해 생존 병사를 3인칭으로 따라갈 수 있습니다. 살아 있는 병사와 `data/world.json`의 누적 개발 인구가 시대와 영토를 결정합니다. 하단의 **병력 현황**에서 공개 병력 집계, 개국공신, 다음 전쟁까지 남은 시간과 병사 검색을 볼 수 있습니다.

## 관리자 촬영 모드

HTTPS 주소나 로컬 루프백에서 관리자 서명 링크를 열면 **촬영 스튜디오**가 나타납니다. 다음 명령은 저장소 루트에서 실행합니다.

```sh
mkdir -p ../dotwar-studio-keys
node world3d/tools/studio-grant.mjs init ../dotwar-studio-keys/private.pem
node world3d/tools/studio-grant.mjs link ../dotwar-studio-keys/private.pem http://127.0.0.1:3000/world3d/ 60
```

`init`은 외부 경로에 비공개 키를 만들고 `world3d/studio-key.json`에 공개 키를 생성합니다. 실제 호스팅에서는 공개 키만 3D 월드와 같은 경로에 배치하고, 링크 발급 시 관리자에게 보일 정확한 URL을 지정합니다. 링크에는 만료가 적용됩니다. 공개 키를 교체하면 이전 키로 발급한 링크의 신규 인증을 차단할 수 있습니다.

이 인증은 정적 사이트의 촬영 UI를 여는 용도입니다. 정적 파일과 공개 월드 데이터에는 누구나 접근할 수 있습니다. 영상과 경로는 로컬에 저장되며, 서버에 쓰거나 운영 시뮬레이션을 변경하는 기능은 없습니다.

- 녹화는 1080×1920이며 한 클립은 최대 2분입니다. 브라우저가 지원하면 MP4로 저장하고, MP4 인코딩을 지원하지 않으면 WebM으로 저장합니다.
- 카메라 지점 사이의 재생 간격은 2초입니다. 최대 40개 지점을 현재 브라우저에 저장하거나 JSON으로 내보낼 수 있습니다.
- 배속은 현재 탭의 시뮬레이션에만 적용됩니다. 숨긴 UI는 **UI 표시** 또는 Esc로 복구합니다.

## 브라우저 검수

저장소 루트에서 `python -m http.server 3000`을 실행합니다. 테스트는 Chromium, `playwright-core`, 녹화 확인용 `ffprobe`를 사용합니다. 다음 명령은 도구를 임시 디렉터리에 설치하고 실제 브라우저에서 실행합니다.

```sh
npm install --prefix /tmp/dotwar-browser playwright-core@1.58.2
export NODE_PATH=/tmp/dotwar-browser/node_modules
node world3d/tests/mobile.cjs
node world3d/tests/atmosphere.cjs
node world3d/tests/studio.cjs
node world3d/tests/territory.cjs
```

기본 Chromium 실행 파일은 `/usr/bin/chromium`입니다. 설치 경로가 다르면 `DOTWAR_CHROMIUM`을 지정합니다. 기본 서버 루트는 `http://127.0.0.1:3000/`입니다. 서버 주소가 다르면 끝에 슬래시가 있는 루트를 `DOTWAR_TEST_URL`로 설정합니다. 테스트는 공개 명부 파일을 바꾸지 않고 브라우저 요청에만 검수 데이터를 응답합니다.

### 한국어 촬영 지시

관리자 모드에서 **촬영 지시**를 열고 문장이나 줄바꿈으로 장면을 입력합니다.

> 마을 전체를 위에서 3초 보여줘. 그다음 거처를 가까이에서 5초 보여줘. 마지막은 모닥불을 비추면서 끝내.

**미리 재생**하면 장면을 순서대로 확인할 수 있습니다. **자동 녹화**는 9:16 녹화를 시작하고 마지막 장면이 끝나면 자동으로 멈춥니다. 이어서 **영상 저장**을 누릅니다.

- 전체 보기, 병사 추적, 모닥불·창고·훈련장·거처·집결지·중앙 광장 촬영을 지원합니다.
- `@계정`이나 병사 ID로 현재 월드에 있는 살아 있는 병사를 촬영 대상으로 지정할 수 있습니다.
- 기본 장면 길이는 3초이며, 장면별 1~60초와 전체 최대 12개 장면·110초를 지원합니다. 예를 들어 `천천히`, `가까이`, `위에서` 같은 표현을 인식합니다.
- 촬영 지시는 브라우저에서 해석하고 마지막으로 실행한 지시를 이 브라우저에 저장합니다.
