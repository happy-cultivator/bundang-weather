# 분당 날씨 알리미 (PWA)

분당의 현재 날씨, 시간별·주간 예보, 미세먼지를 보여주고 비·한파·폭염·초미세먼지를 알려주는 웹앱입니다.
**API 키가 필요 없어요.** 데이터는 [Open-Meteo](https://open-meteo.com/)(키 없이 무료, 비상업 이용)에서 가져옵니다.

## GitHub Pages 배포

1. GitHub에서 새 저장소를 만들고 이 폴더의 파일을 **그대로 루트에** 올립니다 (`index.html`이 최상단).
2. 저장소 **Settings → Pages → Build and deployment → Source** 를 **GitHub Actions** 로 선택합니다.
3. `main` 브랜치에 push 하면 `.github/workflows/pages.yml` 이 자동 배포합니다.
4. `https://<사용자명>.github.io/<저장소명>/` 으로 접속합니다.

> Actions 대신 쓰려면: Source를 **Deploy from a branch → main / (root)** 로 고르고 `.github` 폴더는 지워도 됩니다.

## 설치하기

- Android 크롬: 메뉴 → **앱 설치** (또는 앱 안의 알림 설정 → 앱 설치)
- iPhone Safari: 공유 → **홈 화면에 추가**
- PC 크롬/엣지: 주소창 오른쪽 설치 아이콘

## 알림 동작 방식

서버가 없는 정적 사이트라서 앱이 닫혀 있을 때 서버가 밀어주는 푸시는 보낼 수 없어요(그건 별도 서버와 키가 필요합니다).
대신 다음과 같이 동작합니다.

- 앱을 열거나 다시 화면으로 돌아올 때 조건을 확인해 알림을 보냅니다. 같은 알림은 6시간 단위로 한 번만 보냅니다.
- 설치한 Android 크롬에서는 Periodic Background Sync로 약 3시간 이상 간격(브라우저가 조절)으로 백그라운드 확인을 시도합니다.
- iOS는 홈 화면에 설치한 뒤(16.4 이상)에만 알림을 쓸 수 있고, 백그라운드 확인은 지원하지 않습니다.

## 위치 바꾸기

`core.js` 맨 위의 `LOC` 좌표를 수정하면 됩니다.

## 파일 구성

| 파일 | 역할 |
| --- | --- |
| `index.html`, `style.css`, `app.js` | 화면과 동작 |
| `core.js` | 위치·API 주소·알림 조건 (페이지와 서비스 워커 공용) |
| `sw.js` | 오프라인 캐시, 백그라운드 알림 |
| `manifest.webmanifest`, `icons/` | 설치용 정보와 아이콘 |
| `.github/workflows/pages.yml` | GitHub Pages 자동 배포 |
