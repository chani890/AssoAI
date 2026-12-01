#!/bin/bash

# ==========================================
# AssoAI 로컬 개발 환경 실행 스크립트
# ==========================================

echo "🚀 AssoAI 개발 환경 시작..."

# 1. 변환 서버 시작 (Docker 우선, 실패 시 Node 직접 실행)
echo ""
echo "📦 변환 서버 시작 중..."
cd server

# 기존 3001 포트 점유 프로세스 정리 // ✅ 수정
lsof -ti:3001 | xargs kill -9 2>/dev/null
docker stop assoai-converter 2>/dev/null
docker rm assoai-converter 2>/dev/null

SERVER_STARTED=0
if command -v docker &> /dev/null; then
    docker build -t assoai-converter . > /dev/null 2>&1
    docker run -d -p 3001:3001 --env-file .env --name assoai-converter assoai-converter
    if [ $? -eq 0 ]; then
        SERVER_STARTED=1
        echo "✅ 변환 서버 시작 완료 (Docker): http://localhost:3001"
    fi
fi

if [ "$SERVER_STARTED" -eq 0 ]; then
    echo "⚠️  Docker 사용 불가 — Node로 직접 실행합니다"
    node server.js > /tmp/assoai-converter.log 2>&1 &
    CONVERTER_PID=$!
    echo "$CONVERTER_PID" > /tmp/assoai-converter.pid
    sleep 1
    if kill -0 "$CONVERTER_PID" 2>/dev/null; then
        SERVER_STARTED=1
        echo "✅ 변환 서버 시작 완료 (Node): http://localhost:3001"
    else
        echo "❌ 변환 서버 시작 실패. 로그: /tmp/assoai-converter.log"
        exit 1
    fi
fi

sleep 1
if curl -sf http://localhost:3001/health > /dev/null; then
    echo "💚 헬스체크 통과: /health"
else
    echo "⚠️  헬스체크 실패 — ./stop-dev.sh 후 다시 실행하거나 server/에서 node server.js 를 확인하세요"
fi

# 2. 프론트엔드 서버 시작 (Python SimpleHTTPServer 또는 npx serve)
cd ..
echo ""
echo "🌐 프론트엔드 서버 시작 중..."

if command -v python3 &> /dev/null; then
    echo "Python3 SimpleHTTPServer 사용"
    python3 -m http.server 8000 &
    FRONTEND_PID=$!
    echo "✅ 프론트엔드 서버 시작 완료: http://localhost:8000"
elif command -v npx &> /dev/null; then
    echo "npx serve 사용"
    npx serve -p 8000 &
    FRONTEND_PID=$!
    echo "✅ 프론트엔드 서버 시작 완료: http://localhost:8000"
else
    echo "⚠️  Python3 또는 Node.js가 설치되어 있지 않습니다"
    echo "   수동으로 프론트엔드 서버를 실행해주세요"
fi

echo ""
echo "========================================="
echo "🎉 AssoAI 로컬 환경이 실행되었습니다!"
echo "========================================="
echo ""
echo "📱 프론트엔드: http://localhost:8000"
echo "🔧 변환 서버: http://localhost:3001"
echo "💚 헬스체크: http://localhost:3001/health"
echo ""
echo "종료하려면: ./stop-dev.sh"
echo ""




