#!/bin/bash

# ==========================================
# AssoAI 로컬 개발 환경 종료 스크립트
# ==========================================

echo "🛑 AssoAI 개발 환경 종료 중..."

# Docker 컨테이너 중지 및 제거
docker stop assoai-converter 2>/dev/null
docker rm assoai-converter 2>/dev/null

# 포트 8000, 3001을 사용하는 프로세스 종료
lsof -ti:8000 | xargs kill -9 2>/dev/null
lsof -ti:3001 | xargs kill -9 2>/dev/null # ✅ 수정

echo "✅ 모든 서비스가 종료되었습니다"





