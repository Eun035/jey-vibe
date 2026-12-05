# JEY 바이브코딩 (v2)

교사 연수용 바이브코딩 강의 사이트입니다. 서버와 빌드 도구 없이 파일만으로 동작합니다.
기존 자료(v1)는 고치지 않고, v2의 각 카드에서 기존 자료 카드로 연결만 합니다. 연결 주소는 data/cards.js 맨 위 JEY_V1_BASE 한 곳에서 바꿉니다.

## 폴더

```
index.html          화면 틀
css/style.css       연수 교재형 디자인·강의 모드·인쇄 화면
fonts/              JEY Sans KR(Pretendard 부분 글꼴, OFL)
js/app.js           주소 처리, 카드, 키보드, 타이머, QR (기능 F1~F14)
data/cards.js       카드 30장 (본과정 19 · 이어하기 3 · 서랍 8, 모두 내용 채움)
data/schedule.js    6시간형·3시간형 시간표, 시작 지점
data/notes.js       강사 메모 (?teacher=1 일 때만 보임, 개인정보 금지)
lib/qrcode.js       QR 라이브러리 (qrcode-generator 1.4.4, MIT)
img/og.png          카톡 미리보기 그림 1200×630
img/cards/          카드 그림 — 파일 이름은 카드 번호 (예: A1.jpg)
img/shots/          캡처 — shot-카드번호-순번.webp
img/char/           곁이·잇다 그림
```

## 지금 해야 할 일

1. 곁이·잇다 그림을 `img/char/`에 넣습니다(duo-hello, dui-work, dui-thumb 등 .png).
2. 공개 주소가 정해지면 `index.html`의 `og:image`를 `https://공개주소/img/og.png`처럼 전체 주소로 바꿉니다.
3. 나머지 27장의 카드 내용은 PRD의 '프롬프트 2'로 채웁니다.
4. 캡처 55장을 찍어 `img/shots/`에 넣고 '프롬프트 3'으로 점검합니다.

## 주소 규칙

| 주소 | 화면 |
| --- | --- |
| `#/` | 오늘 수업 |
| `#/plan/3h` | 3시간형 |
| `#/plan/6h/start/C4` | C4부터 시작(R3 먼저) |
| `#/cards` | 카드 목록 |
| `#/card/C3` | 카드 하나 |
| `#/card/C3/2` | 카드의 2단계(강의 모드) |
| `?teacher=1#/card/C3` | 강사 메모 표시 |

단축키: → ← 넘기기 · L 강의 모드 · T 타이머 · Q QR · P 인쇄 · Esc 닫기
