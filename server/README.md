# 📄 Asso AI 파일 변환 서버

PDF, DOCX, PPTX 파일을 텍스트로 변환하는 Node.js 서버입니다.

## 🚀 실행 방법

### 1. 패키지 설치
```bash
cd server
npm install
```

### 2. 서버 실행
```bash
npm start
```

서버가 `http://localhost:3001`에서 실행됩니다.

---

## 📡 API 엔드포인트

### POST `/api/convert`
파일을 텍스트로 변환합니다.

**요청:**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: `file` (파일)

**응답:**
```json
{
  "success": true,
  "text": "추출된 텍스트 내용...",
  "charCount": 1234,
  "fileName": "example.pdf"
}
```

**지원 형식:**
- `.pdf` - PDF 문서
- `.docx` - Word 문서
- `.pptx` - PowerPoint 프레젠테이션

**파일 크기 제한:** 100MB

---

### GET `/api/health`
서버 상태를 확인합니다.

**응답:**
```json
{
  "status": "ok",
  "timestamp": "2025-12-17T12:34:56.789Z"
}
```

---

## 🧪 테스트

### cURL로 테스트
```bash
# 헬스 체크
curl http://localhost:3001/api/health

# 파일 변환
curl -X POST http://localhost:3001/api/convert \
  -F "file=@example.pdf"
```

### JavaScript로 테스트
```javascript
const formData = new FormData();
formData.append('file', file);

const response = await fetch('http://localhost:3001/api/convert', {
    method: 'POST',
    body: formData
});

const result = await response.json();
console.log(result.text);
```

---

## 📦 사용된 라이브러리

- **express** - 웹 서버 프레임워크
- **multer** - 파일 업로드 처리
- **cors** - CORS 설정
- **pdf-parse** - PDF 텍스트 추출
- **mammoth** - DOCX 텍스트 추출
- **jszip** - PPTX 압축 해제
- **xml2js** - PPTX XML 파싱

---

## 🔧 문제 해결

### 포트 3001이 이미 사용 중
```bash
# 포트 사용 프로세스 확인
lsof -ti:3001

# 프로세스 종료
lsof -ti:3001 | xargs kill -9
```

### 파일 변환 실패
- 파일이 손상되지 않았는지 확인
- 지원되는 형식인지 확인 (.pdf, .docx, .pptx)
- 파일 크기가 100MB 이하인지 확인

---

## 📝 로그

서버 실행 시 콘솔에서 다음 로그를 확인할 수 있습니다:

```
🚀 변환 서버 실행 중: http://localhost:3001
📡 변환 엔드포인트: POST http://localhost:3001/api/convert
💚 헬스 체크: GET http://localhost:3001/api/health

지원 형식: PDF, DOCX, PPTX
최대 파일 크기: 100MB
```

변환 요청 시:
```
📄 파일 변환 요청: example.pptx (.pptx)
✅ 변환 완료: 1234자
```
