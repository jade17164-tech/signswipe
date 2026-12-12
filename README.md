# 간판스와이프 (SignSwipe)

한국 여행에서 실제로 보는 간판·메뉴판·안내문의 한국어 단어를 **카드를 밀어서** 익히는 학습 앱입니다.
생성형 AI 과목 중간고사 프로젝트입니다.

- 아이폰·PC에서 바로 써 보기: https://claude.ai/artifact/XfCW2GPUNrewxh6NCFBYVi
- 기획 문서(PRD + SRS): [PRD_SRS.md](PRD_SRS.md)

## 주요 기능

| 기능 | 설명 |
|---|---|
| 스와이프 학습 | 실제 간판 사진 카드 120장. 왼쪽 = 알아요, 오른쪽 = 아직 몰라요, 위 = 저장. 모르는 카드는 간격을 두고 다시 나와요(복습). |
| 실제 발음 | 쓰인 글자와 소리가 다른 단어(약국 → [약꾹])를 발음 규칙 엔진으로 풀어 주고, AI 목소리로 들려줘요. |
| 간판 퀴즈 | 뜻·발음·영어→한국어 5문제. 하트 3개, 연속 정답, XP와 레벨. |
| AI 간판 선생님 | 간판을 찍으면 AI가 단어를 읽고 뜻, 실제 발음, 단어 가족, 헷갈리는 단어를 알려 줘요. 앱에 없는 간판은 내 카드로 추가할 수 있어요. |
| 캐릭터 판이 | 노란 간판 캐릭터가 정답·오답·결과·연속 학습에 반응해요. |
| 한국어 / English | 앱 화면 언어를 바꿀 수 있어요. |

## 실행 방법

설치할 것이 없습니다. 가장 쉬운 방법은 아래 둘 중 하나예요.

1. **링크로 열기**: https://claude.ai/artifact/XfCW2GPUNrewxh6NCFBYVi (로그인 없이 열려요)
2. **파일로 열기**: 저장소를 내려받은 뒤 `design/SignSwipe_prototype.html`을 크롬에서 더블클릭해 열어요.

로컬 서버로 열고 싶다면(파이썬 필요):

```bash
python -m http.server 8765 --directory design --protocol HTTP/1.1
```

브라우저에서 http://localhost:8765/SignSwipe_prototype.html 을 엽니다.

> AI 간판 선생님이 **직접 찍은 사진**을 읽는 기능은 위 링크(1번)와 안드로이드 앱에서 동작해요. 파일로 열면 사진 속 단어를 직접 입력하는 칸이 나오고, 나머지 기능은 모두 똑같이 쓸 수 있어요.

### 안드로이드 앱(APK)

같은 웹 앱을 감싼 안드로이드 앱입니다. 앱 안에서는 ML Kit로 간판 글자를 오프라인으로 읽어요.

**설치 (안드로이드 7.0 이상)**

1. 폰 크롬에서 **[SignSwipe.apk 내려받기](https://github.com/jade17164-tech/signswipe/releases/download/v0.2/SignSwipe.apk)** (또는 [Releases 페이지](https://github.com/jade17164-tech/signswipe/releases/latest))
2. 받은 파일을 열고, "출처를 알 수 없는 앱" 경고가 나오면 **설정 → 이 출처 허용**
3. "Play 프로텍트" 경고가 나오면 **세부정보 더보기 → 무시하고 설치** (앱스토어 앱이 아니라서 나오는 경고예요)

**직접 빌드하기** (JDK 17 이상, Android SDK 필요)

```bash
bash app-android/build.sh
```

결과물은 프로젝트 맨 위의 `SignSwipe.apk`입니다. 소스는 `app-android/`에 있어요.

## 폴더 구성

| 폴더 | 내용 |
|---|---|
| `design/` | 앱 본체 `SignSwipe_prototype.html`, 카드 사진(`photos/`), AI 음성(`audio/typecast/`), 시안 페이지 |
| `app-android/` | 안드로이드 앱 소스와 빌드 스크립트 |
| `docs/` | 이미지 생성 프롬프트, 사진 출처 |
| `qa/` | 자동 테스트 스크립트와 QA 리포트, 화면 캡처 |
| `tools/` | 음성 파일·이미지 프롬프트 생성 스크립트, 발음 엔진 테스트 |

## 생성형 AI 활용

- 카드 사진 일부는 이미지 생성 AI로 만들었어요(프롬프트: `docs/image-prompts.md`). 실제 사진은 위키미디어 커먼즈 자유 라이선스 사진입니다(`docs/photo-credits.md`).
- 단어 음성은 Typecast AI 목소리로 미리 녹음했어요(`tools/make-voices.js`).
- AI 간판 선생님은 사진 속 한국어를 AI가 읽어 단어와 위치를 돌려줘요.
- 앱 코드는 Claude Code와 함께 바이브 코딩으로 만들었어요.

## API 키

API 키는 저장소에 올리지 않았습니다. `tools/make-voices.js`는 키를 환경 변수 `TYPECAST_API_KEY` 또는 `.env.local`(깃에 올라가지 않음)에서 읽어요.
