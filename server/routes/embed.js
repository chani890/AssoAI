import { getRequestUser, ensureApprovedMembership } from "./team-chat.js";
import express from 'express';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

// 조직 문서의 본문을 분할해 임베딩과 함께 저장한다.
router.post('/', async (req, res) => {
  try {
    const { fileId, text, orgId, chunkSize = 800 } = req.body;

    if (!fileId || !text) {
      return res.status(400).json({ 
        error: 'fileId와 text가 필요합니다' 
      });
    }

    if (!orgId) {
      return res.status(400).json({ 
        error: 'orgId가 필요합니다 (조직별 데이터 격리)' 
      });
    }

    const user = await getRequestUser(req);
    await ensureApprovedMembership(orgId, user.id);
    console.log(`파일 검증 시작: fileId=${fileId}, orgId=${orgId}`);

    const { data: file, error: fileError } = await supabase
      .from('files')
      .select('id, org_id, original_name')
      .eq('id', fileId)
      .single();

    if (fileError || !file) {
      console.error('파일 조회 실패:', fileError);
      return res.status(404).json({ 
        error: '파일을 찾을 수 없습니다' 
      });
    }

    if (file.org_id !== orgId) {
      console.error(`권한 없음: 파일 org_id=${file.org_id}, 요청 orgId=${orgId}`);
      return res.status(403).json({ 
        error: '이 파일에 접근할 권한이 없습니다' 
      });
    }

    console.log(`파일 검증 완료: ${file.original_name}`);

    const chunks = splitIntoChunks(text, chunkSize);
    console.log(`${chunks.length}개 청크로 분할 (청크당 최대 ${chunkSize}자)`);

    const embeddings = await createEmbeddings(chunks);

    // 재분석 시 기존 청크를 교체한다.
    const { error: deleteError } = await supabase
      .from('file_chunks')
      .delete()
      .eq('file_id', fileId)
      .eq('org_id', orgId);

    if (deleteError) {
      console.error('기존 청크 삭제 실패:', deleteError);
      throw new Error(`기존 청크 삭제 실패: ${deleteError.message}`);
    }

    const records = chunks.map((chunk, i) => ({
      file_id: fileId,
      org_id: orgId,
      chunk_index: i,
      content: chunk,
      embedding: embeddings[i]
    }));

    const { error } = await supabase
      .from('file_chunks')
      .insert(records);

    if (error) {
      console.error('Supabase 저장 실패:', error);
      throw new Error(`Supabase 저장 실패: ${error.message}`);
    }

    console.log(`임베딩 저장 완료: ${chunks.length}개 청크 (org_id: ${orgId})`);

    res.json({
      success: true,
      chunkCount: chunks.length,
      orgId: orgId  // 응답에 포함 (디버깅용)
    });

  } catch (error) {
    console.error('임베딩 실패:', error);
    res.status(error.status || 500).json({
      error: '임베딩 생성 실패',
      details: error.message 
    });
  }
});

// 단어 경계를 기준으로 청크를 만들고 문자 수 한도를 적용한다.
function splitIntoChunks(text, chunkSize) {
  const chunks = [];
  const sentences = text.split(/[.!?]\s+/);
  
  let currentChunk = '';
  
  for (const sentence of sentences) {

    if (currentChunk.length + sentence.length > chunkSize) {
      if (currentChunk) {
        chunks.push(currentChunk.trim());
      }
      currentChunk = sentence;
    } else {
      currentChunk += (currentChunk ? ' ' : '') + sentence;
    }
  }
  
  if (currentChunk) {
    chunks.push(currentChunk.trim());
  }
  
  return chunks.filter(c => c.length > 0);
}

async function createEmbeddings(texts) {
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: texts
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI API 실패: ${response.statusText}`);
  }

  const data = await response.json();
  return data.data.map(item => item.embedding);
}

export default router;

