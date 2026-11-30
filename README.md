# 오사카, 우리 둘의 여행노트

휴대폰 브라우저에서 초대 링크를 열고 날짜를 고른 뒤, 일정 카드의 **편집** 또는 **+ 추가**로 시간을 바꾸거나 메모를 남길 수 있어요. 양쪽 기기의 변경 사항은 Cloudflare R2에 저장돼요.

## 로컬에서 확인

Node.js 22 이상에서 `node build.mjs`를 실행하고 `offline.html`을 열어요. `node verify.mjs`로 빌드와 일정 저장 동작을 확인할 수 있어요. 로컬 파일에서 편집한 일정은 해당 브라우저에 저장돼요.

| 수정 내용 | 파일 |
| --- | --- |
| 표지와 화면 구성 | `site/index.html` |
| 색상, 티켓, 모바일 레이아웃 | `site/poster.css` |
| 일정 종류별 SVG | `icons.mjs` |
| 로컬 기본 일정 | `seed.json` |

## Cloudflare에서 GitHub 연결

1. Cloudflare 대시보드에서 R2를 활성화하고 `osaka-footnotes-data` 버킷을 만들어요. 이름을 바꾸면 `wrangler.jsonc`의 `bucket_name`도 바꿔요.
2. Workers & Pages에서 GitHub 저장소 `hanul-designer/osaka`를 연결해 Worker를 만들어요. Worker 이름은 `osaka-footnotes`, 운영 브랜치는 `main`, 배포 명령은 `npx wrangler deploy`를 사용해요. 빌드 명령은 `wrangler.jsonc`에 있어요.
3. Worker 설정의 Variables and Secrets에서 `TRIP_INVITE_KEY`를 **Secret**으로 추가해요. 로컬에서 `node build.mjs`를 실행하면 생성되는 `.invite` 값을 쓸 수 있어요. CLI에서는 `npx wrangler secret put TRIP_INVITE_KEY`를 실행한 다음 값을 입력해요.
4. 휴대폰에서 Worker 주소 뒤에 `#`과 초대 키를 붙인 링크를 열어요. 상단의 **초대 링크**를 눌러 친구와 공유해요. 이 링크로 편집 권한을 주므로 보낼 대상을 확인해요.

## 기존 일정 19개 가져오기

개인 일정은 공개 GitHub 저장소 밖에 보관해요. 기존 `seed.json`이 있는 로컬 폴더에서 `node build.mjs`를 실행하면 `dist/trip-bootstrap.json`이 생성돼요. 처음 배포할 때 **아직 일정이 없는 버킷**에만 이 파일을 올려요.

```sh
npx wrangler r2 object put osaka-footnotes-data/trip/december-2026.json --file dist/trip-bootstrap.json --content-type application/json --remote
```

이후 일정은 모바일 웹에서 수정해요. 위 업로드 명령은 기존 공동 편집 내용을 덮어쓰므로 최초 가져오기에만 사용해요.
