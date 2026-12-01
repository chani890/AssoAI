/**
 * AI API 설정 (OpenAI GPT)
 * Asso AI - 학생자치 조직 운영 OS
 *
 * - 로컬: server /api/ai 프록시 (OPENAI_API_KEY는 서버 .env에만)
 * - 프로덕션: Cloudflare /api/ai 또는 동일 프록시
 */

const USE_WORKER_PROXY = window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1';

const API_BASE_URL = (typeof window !== 'undefined' && window.ENV?.API_BASE_URL) || 'http://localhost:3001';
const PROXY_URL = USE_WORKER_PROXY ? '/api/ai' : `${API_BASE_URL}/api/ai`;
const AI_MODEL = (typeof window !== 'undefined' && window.ENV?.AI_MODEL) || 'gpt-4.1-mini';
const SAFETY_GROUNDING_PROMPT = [
  '답변할 때 확인된 정보와 추정을 반드시 구분하세요.',
  '문서 본문, 대화에 제공된 텍스트, 시스템 DB 정보처럼 실제로 주어진 근거만 사용하세요.',
  '파일명, 제목, 태그만 보고 문서 세부 내용을 지어내지 마세요.',
  '근거가 부족하면 모른다고 말하거나 "확인되지 않습니다", "추정입니다"처럼 분명히 표시하세요.',
  '구체적인 시간, 장소, 인원, 준비물, 금액 같은 세부사항은 근거가 있을 때만 말하세요.',
  '출처를 말할 때는 실제로 확인한 문서나 시스템 정보만 언급하세요.'
].join(' ');

if (typeof window !== 'undefined') {
  console.log('🔒 AI API:', USE_WORKER_PROXY ? '프로덕션 프록시' : '로컬 서버 프록시', '| 모델:', AI_MODEL);
}

class AssoAIClient {
  constructor(apiKey) {
    this.apiKey = apiKey || '';
    this.useProxy = true;
    this.proxyUrl = PROXY_URL;
    this.model = AI_MODEL;
  }

  // 공통 요청 함수 (항상 프록시 사용, 키는 서버에만)
  async request(endpoint, body) {
    const payload = { ...body, model: body.model || this.model };
    const response = await fetch(this.proxyUrl, {
        method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

const rawText = await response.text();
    let json = null;
    try {
      json = rawText ? JSON.parse(rawText) : null;
    } catch (_) {
      // ignore
    }

    if (!response.ok) {
      const msg = json?.error?.message || response.statusText || 'Unknown error';
      const err = new Error(`AI API Error ${response.status}: ${msg}`);
      err.status = response.status;
      err.payload = json || rawText;
      throw err;
    }

    return json || {};
  }

  // 1. 회의록 자동 생성 (GPT-4o)
  async generateMeetingMinutes(transcript, context = {}) {
    const prompt = `
다음은 학생자치 조직 회의 녹취록입니다.
아래 형식으로 회의록을 작성해주세요.

녹취록:
${transcript}

회의 정보:
- 날짜: ${context.date || '미정'}
- 참석자: ${context.attendees || '미기록'}

다음 형식으로 JSON을 반환해주세요:
{
  "title": "회의 제목",
  "summary": "전체 요약 (2-3문장)",
  "agenda": [
    {"title": "안건 제목", "content": "논의 내용", "decision": "결정사항"}
  ],
  "action_items": [
    {"title": "할 일", "owner": "담당자", "due_date": "YYYY-MM-DD", "status": "TODO"}
  ],
  "decisions": ["주요 결정사항 1", "주요 결정사항 2"]
}
`;

    const response = await this.request('/chat/completions', {
      model: this.model,
      messages: [
        { role: 'system', content: '당신은 학생자치 조직 회의록 작성 전문가입니다.' },
        { role: 'user', content: prompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3
    });

    return JSON.parse(response.choices[0].message.content);
  }

  // 2. 공문 자동 생성 (GPT-4o)
  async generateDocument(type, data) {
    const prompts = {
      notice: '공지문',
      official: '공문',
      report: '보고서',
      announcement: '안내문'
    };

    const prompt = `
학생자치 조직 ${prompts[type] || '문서'}를 작성해주세요.

내용:
${JSON.stringify(data, null, 2)}

형식:
- 공식적이고 명확한 어조
- 학생회 문서 양식
- 필요한 모든 정보 포함
`;

    const response = await this.request('/chat/completions', {
      model: this.model,
      messages: [
        { role: 'system', content: '당신은 학생자치 조직 공문 작성 전문가입니다.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.5
    });

    return response.choices[0].message.content;
  }

  // 3. AI 채팅 (GPT-4o-mini) - 빠르고 저렴
  async chat(message, context = 'HOME', history = []) {
    const systemPrompts = {
      HOME: '당신은 학생자치 조직 운영을 돕는 AI 비서입니다. 대시보드와 문서 등 확인된 데이터를 기반으로만 답변하세요.',
      INBOX: '당신은 업로드된 파일을 분석하고 분류하는 AI입니다. 파일명만으로 내용을 추정하지 말고 확인된 텍스트만 사용하세요.',
      MEETING: '당신은 회의 관리를 돕는 AI입니다. 회의 자료에 없는 결정사항이나 일정은 추정하지 마세요.',
      BUDGET: '당신은 예산 및 정산 관리를 돕는 AI입니다. 확인된 수치와 거래 정보만 사용하세요.',
      PROJECTS: '당신은 공약 및 프로젝트 관리를 돕는 AI입니다. 확인된 진행 현황과 근거를 우선해 답변하세요.'
    };

    const messages = [
      { role: 'system', content: `${systemPrompts[context] || systemPrompts.HOME} ${SAFETY_GROUNDING_PROMPT} ${typeof CHAT_ANSWER_STYLE_GUIDE !== 'undefined' ? CHAT_ANSWER_STYLE_GUIDE : ''}` },
      ...history,
      { role: 'user', content: message }
    ];

    const response = await this.request('/chat/completions', {
      model: this.model,
      messages: messages,
      temperature: 0.35, // ✅ 수정
      max_tokens: 1400
    });

    return response.choices[0].message.content;
  }

  // 3-1. 추출 텍스트를 "깔끔한 문서(Markdown)"로 문서화 (백그라운드용)
  async documentifyExtractedText(fileName, rawText, { model, maxTokens = 1400 } = {}) {
    const safeName = fileName || '문서';
    const t = String(rawText || '').replace(/\u0000/g, '').trim();
    const preview = t.slice(0, 20000); // 비용/속도 안전장치

    const prompt = `
다음은 파일에서 추출된 "원본 텍스트"입니다. 이를 사람이 읽기 좋은 문서로 정리해 주세요.

목표:
- 불필요한 메타/폰트/언어태그(예: ko-KR, en-US, Arial, ctrTitle, tx1, +mn- 등)와 반복 잡음 제거
- 가능한 한 원문 내용(숫자/일정/장소/준비물/연락처)을 보존
- 표/명단/시간표는 **Markdown 표**로 재구성 (열 제목 유지, 병합셀은 값 반복, 빈칸은 비워두기)
- 슬라이드/페이지처럼 보이면 페이지 구분을 유지(예: --- Page N ---)
- 출력은 Markdown만 (설명/사족/면책/“추출할 수 없음” 문구 금지)

파일명: ${safeName}

원본 텍스트:
${preview}
`;

    const response = await this.request('/chat/completions', {
      model,
      messages: [
        { role: 'system', content: '너는 학생자치 조직 문서 편집자야. 출력은 항상 Markdown만 반환해.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.2,
      max_tokens: maxTokens
    });

    return response.choices[0].message.content;
  }

  // 3-2. 추출 텍스트를 "요약/구조화 문서"로 문서화 (토큰 절약용)
  // - 전체 내용을 그대로 재작성하지 말고, 운영에 필요한 정보 중심으로 압축
  async summarizeExtractedTextToMarkdown(fileName, rawText, { model, maxTokens = 900 } = {}) {
    const safeName = fileName || '문서';
    const t = String(rawText || '').replace(/\u0000/g, '').trim();
    // 앞/뒤를 섞어서 누락을 줄임 (긴 문서 대비)
    const head = t.slice(0, 14000);
    const tail = t.length > 18000 ? t.slice(-6000) : '';
    const mixed = tail ? `${head}\n\n[...중략...]\n\n${tail}` : head;

    const prompt = `
다음은 파일에서 추출된 원본 텍스트(페이지/표 포함)입니다.
이를 "요약/구조화 문서"로 만들어 주세요. (토큰을 아끼기 위해 전체 원문을 다시 쓰지 않습니다)

출력 규칙:
- 출력은 Markdown만
- 절대 "추출할 수 없음/이미지에서 못 읽음" 같은 문장 금지
- 아래 섹션을 포함:
  1) 한 줄 요약
  2) 핵심 체크리스트(준비물/주의사항/필수 링크/연락처)
  3) 일정/시간표(있으면)
  4) 표/명단/배정표 요약: 행 수, 주요 컬럼, 예시 3~5행만 (전체 표를 다 쓰지 말 것)
  5) 페이지별 핵심(최대 1~2줄씩, 전체 페이지 다 필요 없으면 중요한 페이지만)

파일명: ${safeName}

원본 텍스트(일부):
${mixed}
`;

    const response = await this.request('/chat/completions', {
      model,
      messages: [
        { role: 'system', content: '너는 학생자치 조직 문서를 "요약/구조화"하는 편집자야. 출력은 Markdown만.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.2,
      max_tokens: maxTokens
    });

    return response.choices[0].message.content;
  }

  // 4. 영수증 OCR (GPT-4o-Vision)
  async analyzeReceipt(imageBase64) {
    const response = await this.request('/chat/completions', {
      model: this.model,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: `
이 영수증 이미지를 분석해서 다음 정보를 JSON으로 추출해주세요:
{
  "vendor": "거래처명",
  "amount": 금액(숫자만),
  "date": "날짜 YYYY-MM-DD",
  "category": "추정 카테고리 (홍보비/행사비/운영비 등)",
  "items": ["구매 항목들"]
}
`
            },
            {
              type: 'image_url',
              image_url: {
                url: `data:image/jpeg;base64,${imageBase64}`
              }
            }
          ]
        }
      ],
      response_format: { type: 'json_object' },
      max_tokens: 500
    });

    return JSON.parse(response.choices[0].message.content);
  }

  // 4-1. 문서(페이지/슬라이드) 이미지 → 텍스트(구조화) 추출 (멀티모달)
  // - 스캔본 PDF, PPT→PDF(텍스트 레이어 없음/깨짐) 같은 케이스에 사용
  // - imageBase64List: ["...base64...", "..."] (data URL prefix 없이 base64만)
  async analyzeDocumentImages(imageBase64List, instruction, { model, maxTokens = 1200 } = {}) {
    const images = (imageBase64List || [])
      .filter(Boolean)
      .slice(0, 10) // 안전장치: 한 번에 너무 많이 보내지 않음
      .map(b64 => ({
        type: 'image_url',
        image_url: { url: `data:image/jpeg;base64,${b64}` }
      }));

    const response = await this.request('/chat/completions', {
      model,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: instruction || '이 문서 이미지를 읽고 핵심 내용을 한국어로 정리해줘.'
            },
            ...images
          ]
        }
      ],
      temperature: 0.2,
      max_tokens: maxTokens
    });

    return response.choices[0].message.content;
  }

  // 5. 음성 → 텍스트 (Whisper)
  async transcribeAudio(audioBlob) {
    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.webm');
    formData.append('model', 'whisper-1');
    formData.append('language', 'ko');

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`
      },
      body: formData
    });

    const result = await response.json();
    return result.text;
  }

  // 6. 파일 분류 (GPT-4o-mini) - 인박스용
  async classifyFile(fileName, content) {
    const prompt = `
파일명: ${fileName}
내용 미리보기: ${content.substring(0, 500)}

이 파일이 다음 중 어디에 해당하는지 분류해주세요:
- MEETING: 회의록, 회의 관련
- BUDGET: 예산, 정산, 영수증
- DOCUMENT: 공문, 공지
- PROJECT: 프로젝트, 공약 관련
- OTHER: 기타

JSON 형식으로 답변:
{
  "category": "분류",
  "confidence": 0.95,
  "suggested_tag": "추천 태그"
}
`;

    const response = await this.request('/chat/completions', {
      model: this.model,
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    });

    return JSON.parse(response.choices[0].message.content);
  }

  // 7. 인수인계 리포트 생성 (GPT-4o)
  async generateHandoverReport(termData) {
    const prompt = `
다음은 이번 임기의 운영 데이터입니다.
신규 집행부를 위한 인수인계 리포트를 작성해주세요.

데이터:
${JSON.stringify(termData, null, 2)}

다음 항목을 포함해주세요:
1. 전체 요약
2. 예산 집행 현황
3. 공약 이행률
4. 진행 중 프로젝트
5. 주요 인계사항
6. 다음 임기 권장사항
`;

    const response = await this.request('/chat/completions', {
      model: this.model,
      messages: [
        { role: 'system', content: '당신은 학생자치 조직 인수인계 전문가입니다.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.4
    });

    return response.choices[0].message.content;
  }

  // 8. 텍스트 임베딩 생성 (RAG용)
  async createEmbedding(text) {
    // 텍스트가 너무 길면 잘라냄 (8000 토큰 제한)
    const maxLength = 8000;
    const truncatedText = text.length > maxLength 
      ? text.substring(0, maxLength) + '...' 
      : text;

    const response = await this.request('/embeddings', {
      model: 'text-embedding-3-small',
      input: truncatedText,
      encoding_format: 'float'
    });

    // 1536차원 벡터 반환
    return response.data[0].embedding;
  }

  // 9. 배치 임베딩 생성 (여러 텍스트를 한 번에)
  async createEmbeddings(texts) {
    const response = await this.request('/embeddings', {
      model: 'text-embedding-3-small',
      input: texts,
      encoding_format: 'float'
    });

    return response.data.map(item => item.embedding);
  }
}

// 전역 클라이언트 생성
let assoAI = null;

function initializeAssoAI(apiKey) {
  assoAI = new AssoAIClient(apiKey);
  console.log('✅ Asso AI Client 초기화 완료');
  return assoAI;
}

// 브라우저 환경에서 사용
if (typeof window !== 'undefined') {
  window.AssoAIClient = AssoAIClient;
  window.initializeAssoAI = initializeAssoAI;
}

// Node.js 환경에서 사용
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { AssoAIClient, initializeAssoAI };
}
