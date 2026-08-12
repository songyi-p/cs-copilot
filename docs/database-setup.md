# PostgreSQL·Auth.js 설정

## 구성

애플리케이션과 DB는 별도로 배포한다.

```text
Browser
  → Vercel Next.js
  → Auth.js 및 Route Handler
  → Prisma Client
  → managed PostgreSQL
```

이 저장소는 Prisma 7의 PostgreSQL driver adapter를 사용한다. 일반 Next.js 요청은 connection
pooling이 적용된 `DATABASE_URL`을 사용하고, Prisma migration과 seed는 `DIRECT_URL`을 우선
사용한다.

## Neon 연결

1. Vercel Marketplace 또는 Neon Console에서 PostgreSQL 프로젝트를 생성한다.
2. Vercel Function과 가까운 DB 리전을 선택한다.
3. pooled 연결 문자열을 Vercel 프로젝트의 `DATABASE_URL`로 등록한다.
4. direct 연결 문자열을 `DIRECT_URL`로 등록한다.
5. `AUTH_SECRET`과 `AUTH_TRUST_HOST=true`를 등록한다.
6. Preview와 Production 환경에 필요한 값을 각각 연결한다.

실제 연결 문자열과 secret은 Git에 추가하지 않는다. 로컬에서는 `.env.example`을 참고해
`.env.local`을 직접 구성한다.

```dotenv
DATABASE_URL=
DIRECT_URL=
AUTH_SECRET=
AUTH_TRUST_HOST=true
OPENAI_API_KEY=
OPENAI_MODEL=gpt-5.4-nano
```

Auth.js secret은 다음 명령으로 생성할 수 있다.

```bash
openssl rand -base64 32
```

## 초기화와 배포

로컬 개발 DB에서 새 migration을 만들 때:

```bash
npm run db:migrate -- --name <migration-name>
```

새 DB나 운영 DB에 이미 커밋된 migration을 적용할 때:

```bash
npm run db:migrate:deploy
```

초기 데모 데이터를 넣을 때:

```bash
npm run db:seed
```

seed는 upsert 기반이므로 같은 DB에서 다시 실행할 수 있다. 다음 운영 데이터를 이전한다.

- `customers.json`
- `orders.json`
- `shipments.json`
- `tickets.json`
- `action-history.json`
- `policy-references.json`

`prisma/verification/data/ai-evaluation-cases.json`과 `src/data/policy-search-index.json`은 런타임
DB 데이터가 아니라 평가·검색용 데이터이므로 seed하지 않는다.

운영 배포에서는 여러 Vercel 인스턴스가 동시에 migration을 실행하지 않도록 애플리케이션의
일반 요청 경로와 분리한 CI/CD 단계에서 `prisma migrate deploy`를 한 번 실행한다. `postinstall`은
Prisma Client 생성만 수행한다.

## 데모 인증

seed는 상담사 3명과 관리자 1명, 각 담당자에게 배정된 데모 티켓을 만든다. 익명 사용자는 첫
화면에서 계정을 선택하며 기본값은 윤서연 상담사다. Auth.js Credentials provider는 전달받은
`agentId`와 일치하는 활성 상담사가 실제 DB에 있는지 확인한 뒤 JWT 세션을 발급한다. 세션에는
사용자 ID, `agentId`, `role`을 저장한다.

각 업무 API는 세션의 `agentId`를 다시 DB의 활성 `Agent`와 대조한다. 일반 상담사는 배정된
티켓만 조회하고, 관리자는 전체 티켓을 조회할 수 있다. 자유 회원가입과 실제 조직 초대 흐름은
현재 데모 범위에 포함하지 않는다.

## 배포 후 확인

- 익명 첫 화면에서 계정 선택, 데모 시작 버튼과 오류 상태가 표시되는지 확인
- 일반 상담사 계정에는 배정 티켓만, 관리자 계정에는 전체 티켓이 표시되는지 확인
- 헤더에서 계정을 전환하면 새 계정의 권한과 티켓 캐시가 즉시 반영되는지 확인
- 초안 저장 후 새로고침해도 내용과 `DRAFT_SAVED` 이력이 유지되는지 확인
- 답변 승인 시 티켓과 `RESPONSE_APPROVED` 이력이 함께 저장되는지 확인
- 이관 시 현재 목록에서 티켓이 사라지고 새 담당자에게 `IN_REVIEW` 상태로 전달되는지 확인
- 새 담당자가 이관받은 티켓에서 AI 제안을 다시 받고 초안을 수정·승인할 수 있는지 확인
- 티켓 상세의 고객 연락처가 마스킹되고 주문별 배송지·출고 상태가 표시되는지 확인
- 중복 승인·이관 요청이 부분 저장 없이 `409`로 실패하는지 확인
- 비로그인 요청과 다른 상담사의 티켓 상세 요청이 차단되는지 확인
- AI 요청에 고객 개인정보 원문, 상담사, 처리 이력이 포함되지 않는지 확인
- AI 요청의 `customerFacts`와 출고 사실이 DB 상태와 일치하는지 확인
- `npm run db:sync-policies` 실행 후 `PolicySection.embedding`이 모두 채워졌는지 확인
- `npm run ai:verify-policy-search-quality`로 30개 평가 문의의 정책 검색 재현율이 기준선 이상인지 확인
- `npm run ai:verify-unnecessary-info-requests`로 대표 평가 문의의 AI 답변이 이미 확보된 이름, 연락처,
  이메일과 배송지를 다시 요청하지 않는지 확인

## 정책 데이터

정책 Markdown은 Git에서 관리하며 `npm run db:sync-policies`가 이를 `Policy`, `PolicySection`으로
동기화하고 각 섹션의 1536차원 임베딩을 생성합니다. 런타임에서는 문의 제목과 본문을 임베딩해
pgvector 유사도 상위 12개 후보를 찾은 뒤, 문의 카테고리·주문 상태·키워드 일치 점수를 더해 상위
3개를 선택합니다.

AI 요청은 클라이언트가 전달한 정책이 아니라 서버가 현재 티켓에서 직접 검색한 정책 섹션만
사용합니다. 정책 수가 수천 개 이상으로 늘어나면 HNSW 또는 IVFFlat 인덱스를 추가할 수 있지만,
AI에 전달하는 허용 필드는 계속 정책 ID·섹션·본문으로 제한합니다.
