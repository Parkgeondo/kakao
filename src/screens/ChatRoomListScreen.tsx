import React, { useState } from 'react'
import { ChatRoom } from '../types'

const MOCK_ROOMS: ChatRoom[] = [
  {
    id: '1',
    name: '알파팀',
    avatar: 'A',
    lastMessage: '오늘 스프린트 회의는 3시에 시작해요!',
    timestamp: '오후 3:42',
    unread: 5,
    online: true,
  },
  {
    id: '2',
    name: '김민준',
    avatar: '민',
    lastMessage: '네, 알겠습니다. 감사해요!',
    timestamp: '오후 2:15',
    unread: 0,
    online: true,
  },
  {
    id: '3',
    name: '디자인팀',
    avatar: 'D',
    lastMessage: '새 컴포넌트 디자인 올렸어요, 확인해주세요',
    timestamp: '오후 1:33',
    unread: 2,
    online: false,
  },
  {
    id: '4',
    name: '이서연',
    avatar: '서',
    lastMessage: '자료 공유해드릴게요~',
    timestamp: '오전 11:20',
    unread: 1,
    online: false,
  },
  {
    id: '5',
    name: '3D 개발 채널',
    avatar: '3D',
    lastMessage: 'Three.js r169 업데이트 내용 공유해요!',
    timestamp: '어제',
    unread: 0,
    online: false,
  },
  {
    id: '6',
    name: '박지호',
    avatar: '지',
    lastMessage: '언제 시간 되세요? 미팅 잡아요',
    timestamp: '어제',
    unread: 3,
    online: true,
  },
  {
    id: '7',
    name: '프론트엔드 스터디',
    avatar: 'FE',
    lastMessage: 'React Three Fiber 정말 편하네요 ㅎㅎ',
    timestamp: '2일 전',
    unread: 0,
    online: false,
  },
]

const AVATAR_COLORS = [
  '#6366f1', '#a855f7', '#ec4899', '#22d3ee', '#f59e0b',
  '#10b981', '#3b82f6', '#ef4444',
]

function getAvatarColor(id: string) {
  const idx = parseInt(id, 10) % AVATAR_COLORS.length
  return AVATAR_COLORS[idx]
}

interface Props {
  onSelectRoom: (room: ChatRoom) => void
}

export default function ChatRoomListScreen({ onSelectRoom }: Props) {
  const [search, setSearch] = useState('')

  const filtered = MOCK_ROOMS.filter(
    (r) =>
      r.name.includes(search) || r.lastMessage.includes(search)
  )

  return (
    <div style={s.container}>
      <div style={s.header}>
        <span style={s.headerTitle}>메시지</span>
        <button style={s.iconBtn}>✏️</button>
      </div>

      <div style={s.searchWrap}>
        <div style={s.searchBox}>
          <span style={s.searchIcon}>🔍</span>
          <input
            style={s.searchInput}
            placeholder="검색..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              style={s.clearBtn}
              onClick={() => setSearch('')}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div style={s.list}>
        {filtered.length === 0 && (
          <div style={s.empty}>검색 결과가 없습니다</div>
        )}
        {filtered.map((room) => (
          <div
            key={room.id}
            style={s.roomItem}
            onClick={() => onSelectRoom(room)}
          >
            <div style={s.avatarWrap}>
              <div
                style={{
                  ...s.avatar,
                  backgroundColor: getAvatarColor(room.id),
                }}
              >
                {room.avatar}
              </div>
              {room.online && <div style={s.onlineDot} />}
            </div>

            <div style={s.roomInfo}>
              <div style={s.roomRow}>
                <span style={s.roomName}>{room.name}</span>
                <span style={s.roomTime}>{room.timestamp}</span>
              </div>
              <div style={s.roomRow}>
                <span style={s.lastMsg}>{room.lastMessage}</span>
                {room.unread > 0 && (
                  <div style={s.badge}>{room.unread}</div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: '#0f0f1a',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '16px 20px 12px',
    backgroundColor: '#0f0f1a',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 700,
    color: '#e2e8f0',
    letterSpacing: -0.5,
  },
  iconBtn: {
    background: 'none',
    border: 'none',
    fontSize: 20,
    cursor: 'pointer',
    padding: 6,
    WebkitTapHighlightColor: 'transparent',
  },
  searchWrap: {
    padding: '0 16px 12px',
  },
  searchBox: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#1e1e38',
    borderRadius: 12,
    padding: '8px 14px',
    gap: 8,
  },
  searchIcon: { fontSize: 14, opacity: 0.6 },
  searchInput: {
    flex: 1,
    background: 'none',
    border: 'none',
    outline: 'none',
    color: '#e2e8f0',
    fontSize: 15,
    fontFamily: 'inherit',
  },
  clearBtn: {
    background: 'none',
    border: 'none',
    color: '#64748b',
    fontSize: 13,
    cursor: 'pointer',
    padding: 2,
  },
  list: {
    flex: 1,
    overflowY: 'auto',
  },
  empty: {
    textAlign: 'center',
    color: '#475569',
    padding: 40,
    fontSize: 14,
  },
  roomItem: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 20px',
    gap: 14,
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
    transition: 'background 0.15s',
    borderBottom: '1px solid #1a1a2e',
  },
  avatarWrap: {
    position: 'relative',
    flexShrink: 0,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#fff',
    fontSize: 14,
    fontWeight: 700,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    border: '2px solid #0f0f1a',
  },
  roomInfo: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  roomRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  roomName: {
    color: '#e2e8f0',
    fontSize: 15,
    fontWeight: 600,
  },
  roomTime: {
    color: '#475569',
    fontSize: 12,
    flexShrink: 0,
  },
  lastMsg: {
    color: '#64748b',
    fontSize: 13,
    flex: 1,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  badge: {
    backgroundColor: '#6366f1',
    color: '#fff',
    fontSize: 11,
    fontWeight: 700,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 5px',
    flexShrink: 0,
  },
}
