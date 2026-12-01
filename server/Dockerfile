# ===================================
# AssoAI 파일 변환 서버 Dockerfile
# Node.js + LibreOffice + 한글 폰트
# ===================================

FROM node:18-bullseye-slim

# 메타데이터
LABEL maintainer="AssoAI Team"
LABEL description="Document conversion server with LibreOffice"

# 작업 디렉토리 생성
WORKDIR /app

# 시스템 패키지 업데이트 및 LibreOffice 설치
# 한글 처리를 위한 폰트도 함께 설치
RUN apt-get update && apt-get install -y \
    libreoffice \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    libreoffice-l10n-ko \
    fonts-nanum \
    fonts-nanum-coding \
    fonts-nanum-extra \
    poppler-utils \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

# LibreOffice 설치 확인 (헬스체크용)
RUN soffice --version

# package.json과 package-lock.json 먼저 복사 (캐시 최적화)
COPY package*.json ./

# 프로덕션 의존성만 설치
RUN npm ci --only=production

# 서버 코드 복사
COPY . .

# uploads 디렉토리 생성 (권한 설정)
RUN mkdir -p uploads && chmod 777 uploads

# 포트 노출
EXPOSE 3001

# 헬스체크 (선택사항이지만 프로덕션에서 권장)
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3001/health', (r) => {process.exit(r.statusCode === 200 ? 0 : 1)})"

# 프로세스 매니저 없이 직접 실행 (컨테이너 환경에서 권장)
# PM2는 불필요 (Cloudflare/Docker가 재시작 관리)
CMD ["node", "convert-server.cjs"]





