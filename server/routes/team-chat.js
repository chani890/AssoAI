import express from 'express';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const router = express.Router();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

export async function getRequestUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!token) {
    throw Object.assign(new Error('인증 토큰이 없습니다'), { status: 401 });
  }

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) {
    throw Object.assign(new Error('사용자 인증에 실패했습니다'), { status: 401, details: error?.message });
  }

  return data.user;
}

export async function ensureApprovedMembership(orgId, userId) {
  const { data, error } = await supabase
    .from('org_memberships')
    .select('id, org_id, user_id, role, status')
    .eq('org_id', orgId)
    .eq('user_id', userId)
    .eq('status', 'APPROVED')
    .maybeSingle();

  if (error || !data) {
    throw Object.assign(new Error('조직 접근 권한이 없습니다'), { status: 403, details: error?.message });
  }

  return data;
}

async function loadApprovedMembers(orgId) {
  const { data: memberships, error: membershipError } = await supabase
    .from('org_memberships')
    .select('id, org_id, user_id, role, status, joined_at')
    .eq('org_id', orgId)
    .eq('status', 'APPROVED')
    .order('joined_at', { ascending: true });

  if (membershipError) throw membershipError;

  const userIds = (memberships || []).map(member => member.user_id);
  let profileMap = {};

  if (userIds.length) {
    const { data: profiles, error: profileError } = await supabase
      .from('profiles')
      .select('user_id, display_name')
      .in('user_id', userIds);

    if (profileError) throw profileError;
    profileMap = Object.fromEntries((profiles || []).map(profile => [profile.user_id, profile]));
  }

  return (memberships || []).map(member => ({
    ...member,
    profiles: profileMap[member.user_id] || { display_name: '(이름 미입력)' }
  }));
}

// 조직 기본 채팅방과 참여 목록을 맞춘다.
async function ensureDefaultRoom(orgId, userId) {
  const approvedMembers = await loadApprovedMembers(orgId);
  if (!approvedMembers.length) return null;

  const { data: existingRoom, error: roomError } = await supabase
    .from('chat_rooms')
    .select('id')
    .eq('org_id', orgId)
    .eq('room_type', 'GROUP')
    .eq('title', '전체방')
    .maybeSingle();

  if (roomError) throw roomError;

  let roomId = existingRoom?.id;
  if (!roomId) {
    const { data: createdRoom, error: createRoomError } = await supabase
      .from('chat_rooms')
      .insert([{ org_id: orgId, room_type: 'GROUP', title: '전체방', created_by: userId }])
      .select('id')
      .single();

    if (createRoomError) throw createRoomError;
    roomId = createdRoom.id;
  }

  const { data: currentMembers, error: currentMembersError } = await supabase
    .from('chat_room_members')
    .select('user_id')
    .eq('org_id', orgId)
    .eq('room_id', roomId);

  if (currentMembersError) throw currentMembersError;

  const existingUserIds = new Set((currentMembers || []).map(item => item.user_id));
  const missingMembers = approvedMembers
    .filter(member => !existingUserIds.has(member.user_id))
    .map(member => ({
      room_id: roomId,
      org_id: orgId,
      user_id: member.user_id,
      role: member.user_id === userId ? 'OWNER' : 'MEMBER'
    }));

  if (missingMembers.length) {
    const { error: insertMemberError } = await supabase
      .from('chat_room_members')
      .insert(missingMembers);
    if (insertMemberError) throw insertMemberError;
  }

  return roomId;
}

router.get('/rooms', async (req, res) => {
  try {
    const orgId = String(req.query.orgId || '').trim();
    if (!orgId) {
      return res.status(400).json({ error: 'orgId가 필요합니다' });
    }

    const user = await getRequestUser(req);
    await ensureApprovedMembership(orgId, user.id);
    await ensureDefaultRoom(orgId, user.id);

    const members = await loadApprovedMembers(orgId);

    const { data: roomMemberships, error: roomMembershipsError } = await supabase
      .from('chat_room_members')
      .select('room_id')
      .eq('org_id', orgId)
      .eq('user_id', user.id);
    if (roomMembershipsError) throw roomMembershipsError;

    const roomIds = [...new Set((roomMemberships || []).map(item => item.room_id).filter(Boolean))];

    if (!roomIds.length) {
      return res.json({ rooms: [], memberships: [], messages: [], members, currentUserId: user.id });
    }

    const { data: rooms, error: roomsError } = await supabase
      .from('chat_rooms')
      .select('id, org_id, room_type, title, created_by, direct_key, last_message_at, created_at, updated_at, is_archived')
      .eq('org_id', orgId)
      .eq('is_archived', false)
      .in('id', roomIds)
      .order('last_message_at', { ascending: false });
    if (roomsError) throw roomsError;

    const { data: memberships, error: membershipsError } = await supabase
      .from('chat_room_members')
      .select('room_id, user_id, role, last_read_at, org_id')
      .eq('org_id', orgId)
      .in('room_id', roomIds);
    if (membershipsError) throw membershipsError;

    const { data: messages, error: messagesError } = await supabase
      .from('chat_room_messages')
      .select('id, room_id, sender_user_id, content, created_at')
      .eq('org_id', orgId)
      .in('room_id', roomIds)
      .order('created_at', { ascending: true });
    if (messagesError) throw messagesError;

    return res.json({ rooms: rooms || [], memberships: memberships || [], messages: messages || [], members, currentUserId: user.id });
  } catch (error) {
    console.error('팀 채팅 room 목록 로드 실패:', error);
    return res.status(error.status || 500).json({
      error: error.message || '팀 채팅을 불러오지 못했습니다',
      details: error.details || null
    });
  }
});

router.post('/rooms/direct', async (req, res) => {
  try {
    const { orgId, targetUserId } = req.body || {};
    if (!orgId || !targetUserId) {
      return res.status(400).json({ error: 'orgId와 targetUserId가 필요합니다' });
    }

    const user = await getRequestUser(req);
    await ensureApprovedMembership(orgId, user.id);
    await ensureApprovedMembership(orgId, targetUserId);

    const directKey = [user.id, targetUserId].sort().join(':');

    const { data: existingRoom, error: existingError } = await supabase
      .from('chat_rooms')
      .select('id')
      .eq('org_id', orgId)
      .eq('room_type', 'DIRECT')
      .eq('direct_key', directKey)
      .maybeSingle();
    if (existingError) throw existingError;

    let roomId = existingRoom?.id;
    if (!roomId) {
      const approvedMembers = await loadApprovedMembers(orgId);
      const targetMember = approvedMembers.find(member => member.user_id === targetUserId);
      const title = targetMember?.profiles?.display_name || '1:1 대화';

      const { data: createdRoom, error: createRoomError } = await supabase
        .from('chat_rooms')
        .insert([{ org_id: orgId, room_type: 'DIRECT', title, created_by: user.id, direct_key: directKey }])
        .select('id')
        .single();
      if (createRoomError) throw createRoomError;
      roomId = createdRoom.id;

      const { error: memberInsertError } = await supabase
        .from('chat_room_members')
        .insert([
          { room_id: roomId, org_id: orgId, user_id: user.id, role: 'OWNER' },
          { room_id: roomId, org_id: orgId, user_id: targetUserId, role: 'MEMBER' }
        ]);
      if (memberInsertError) throw memberInsertError;
    }

    return res.json({ roomId });
  } catch (error) {
    console.error('1:1 채팅 생성 실패:', error);
    return res.status(error.status || 500).json({ error: error.message || '1:1 채팅 생성 실패', details: error.details || null });
  }
});

router.post('/rooms/group', async (req, res) => {
  try {
    const { orgId, title, memberIds = [] } = req.body || {};
    const safeTitle = String(title || '').trim();
    if (!orgId || !safeTitle || safeTitle.length > 80 || !Array.isArray(memberIds) || memberIds.length > 50 || memberIds.some(id => typeof id !== 'string')) {
      return res.status(400).json({ error: '조직, 채팅방 이름(최대 80자), 조직원(최대 50명)을 확인해주세요' });
    }

    const user = await getRequestUser(req);
    await ensureApprovedMembership(orgId, user.id);

    const approvedMembers = await loadApprovedMembers(orgId);
    const approvedUserIds = new Set(approvedMembers.map(member => member.user_id));
    if (memberIds.some(id => !approvedUserIds.has(id))) return res.status(403).json({ error: '현재 조직의 승인된 조직원만 초대할 수 있습니다' });
    const participantIds = [...new Set([user.id, ...memberIds])];
    if (participantIds.length < 2) return res.status(400).json({ error: '함께할 조직원을 한 명 이상 선택해주세요' });

    const { data: createdRoom, error: createRoomError } = await supabase
      .from('chat_rooms')
      .insert([{ org_id: orgId, room_type: 'GROUP', title: safeTitle, created_by: user.id }])
      .select('id')
      .single();
    if (createRoomError) throw createRoomError;

    const { error: memberInsertError } = await supabase
      .from('chat_room_members')
      .insert(participantIds.map(memberId => ({
        room_id: createdRoom.id,
        org_id: orgId,
        user_id: memberId,
        role: memberId === user.id ? 'OWNER' : 'MEMBER'
      })));
    if (memberInsertError) throw memberInsertError;

    return res.json({ roomId: createdRoom.id });
  } catch (error) {
    console.error('단체 채팅 생성 실패:', error);
    return res.status(error.status || 500).json({ error: error.message || '단체 채팅 생성 실패', details: error.details || null });
  }
});

router.post('/messages', async (req, res) => {
  try {
    const { orgId, roomId, content } = req.body || {};
    const safeContent = String(content || '').trim();
    if (!orgId || !roomId || !safeContent) {
      return res.status(400).json({ error: 'orgId, roomId, content가 필요합니다' });
    }

    const user = await getRequestUser(req);
    await ensureApprovedMembership(orgId, user.id);

    const { data: membership, error: membershipError } = await supabase
      .from('chat_room_members')
      .select('room_id')
      .eq('org_id', orgId)
      .eq('room_id', roomId)
      .eq('user_id', user.id)
      .maybeSingle();
    if (membershipError || !membership) {
      throw Object.assign(new Error('이 채팅방에 참여 중인 멤버가 아닙니다'), { status: 403, details: membershipError?.message });
    }

    const now = new Date().toISOString();
    const { data: inserted, error: insertError } = await supabase
      .from('chat_room_messages')
      .insert([{ org_id: orgId, room_id: roomId, sender_user_id: user.id, content: safeContent, message_type: 'TEXT' }])
      .select('id')
      .single();
    if (insertError) throw insertError;

    await supabase
      .from('chat_room_members')
      .update({ last_read_at: now })
      .eq('org_id', orgId)
      .eq('room_id', roomId)
      .eq('user_id', user.id);

    return res.json({ messageId: inserted?.id || null });
  } catch (error) {
    console.error('채팅 메시지 전송 실패:', error);
    return res.status(error.status || 500).json({ error: error.message || '메시지 전송 실패', details: error.details || null });
  }
});

router.post('/rooms/:roomId/read', async (req, res) => {
  try {
    const roomId = req.params.roomId;
    const { orgId } = req.body || {};
    if (!orgId || !roomId) {
      return res.status(400).json({ error: 'orgId와 roomId가 필요합니다' });
    }

    const user = await getRequestUser(req);
    await ensureApprovedMembership(orgId, user.id);

    const { error } = await supabase
      .from('chat_room_members')
      .update({ last_read_at: new Date().toISOString() })
      .eq('org_id', orgId)
      .eq('room_id', roomId)
      .eq('user_id', user.id);
    if (error) throw error;

    return res.json({ success: true });
  } catch (error) {
    console.error('채팅 읽음 처리 실패:', error);
    return res.status(error.status || 500).json({ error: error.message || '읽음 처리 실패', details: error.details || null });
  }
});

export default router;
