# 오사카, 우리 둘의 여행노트

휴대폰 브라우저에서 초대 링크를 열고 날짜를 고른 뒤, 일정 카드의 **편집** 또는 **+ 추가**로 시간을 바꾸거나 메모를 남길 수 있어요. 양쪽 기기의 변경 사항은 Cloudflare D1에 저장돼요.

## 로컬에서 확인

Node.js 22 이상에서 `node build.mjs`를 실행하고 `offline.html`을 열어요. `node verify.mjs`로 빌드와 일정 저장 동작을 확인할 수 있어요. 로컬 파일에서 편집한 일정은 해당 브라우저에 저장돼요.

| 수정 내용 | 파일 |
| --- | --- |
| 표지와 화면 구성 | `site/index.html` |
| 색상, 티켓, 모바일 레이아웃 | `site/poster.css` |
| 일정 종류별 SVG | `icons.mjs` |
| 로컬 기본 일정 | `seed.json` |

## Cloudflare에서 GitHub 연결

1. Cloudflare 대시보드에서 D1 데이터베이스를 만들고 `wrangler.jsonc`에 이름과 ID를 입력해요. 첫 배포 전에 `migrations/0001_trip_state.sql`을 적용해요.
2. Workers & Pages에서 GitHub 저장소 `hanul-designer/osaka`를 연결해 Worker를 만들어요. Worker 이름은 `osaka-footnotes`, 운영 브랜치는 `main`, 배포 명령은 `npx wrangler deploy`를 사용해요. 빌드 명령은 `wrangler.jsonc`에 있어요.
3. 로컬에서 `node build.mjs`를 실행하면 `.invite`에 초대 키가 생성돼요. Worker 설정의 Variables and Secrets에 이 값의 SHA-256 해시를 `TRIP_INVITE_HASH`로 추가해요. 초대 링크에는 해시 대신 원래 키를 사용해요.
4. 휴대폰에서 Worker 주소 뒤에 `#`과 초대 키를 붙인 링크를 열어요. 상단의 **초대 링크**를 눌러 친구와 공유해요. 이 링크로 편집 권한을 주므로 보낼 대상을 확인해요.

## 기존 일정 19개 가져오기

개인 일정은 공개 GitHub 저장소 밖에 보관해요. 기존 `seed.json`이 있는 로컬 폴더에서 `node build.mjs`를 실행하면 `dist/trip-bootstrap.sql`이 생성돼요. 최초 배포에서만 실행하면 돼요.

```sh
npx wrangler d1 migrations apply osaka-footnotes-data --remote
npx wrangler d1 execute osaka-footnotes-data --file dist/trip-bootstrap.sql --remote
```

이후 일정은 모바일 웹에서 수정해요. 같은 일정이 이미 있으면 가져오기는 기존 내용을 보존해요.
