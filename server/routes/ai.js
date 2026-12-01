/**
 * OpenAI API 프록시
 * POST /api/ai - OpenAI Chat/Embeddings 요청 전달
 */

import express from 'express';

const router = express.Router();

const OPENAI_BASE = 'https://api.openai.com/v1';
const DEFAULT_MODEL = process.env.OPENAI_MODEL || 'gpt-4.1-mini';

router.post('/', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: { message: 'OPENAI_API_KEY가 설정되지 않았습니다. server/.env를 확인하세요.' }
    });
  }

  try {
    const body = { ...req.body };
    body.model = body.model || DEFAULT_MODEL;

    const isEmbedding = body.model && String(body.model).includes('embedding');
    const endpoint = isEmbedding ? '/embeddings' : '/chat/completions';
    const url = `${OPENAI_BASE}${endpoint}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json(data);
    }

    res.json(data);
  } catch (err) {
    console.error('OpenAI proxy error:', err);
    res.status(500).json({
      error: { message: err.message || 'Internal server error' }
    });
  }
});

export default router;
