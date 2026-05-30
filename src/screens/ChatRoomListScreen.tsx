/**
 * ChatRoomListScreen — 대화 + 친구 두 탭으로 구성된 메인 리스트 화면
 *
 * 대화 탭: 상단 배너 + "참여 중" 섹션 + 채팅방 목록
 * 친구 탭: 서로 친구 / 추천 서브탭 + 친구 카드들
 */
import React, { useState } from 'react'
import { ChatRoom } from '../types'
import ChatDetailPanel, { PanelMessage } from '../components/ChatDetailPanel'
import roomBotAvatar from '../components/graphic/profile2.png'
import SearchIcon from '../components/icons/header/search.svg'
import PluseIcon from '../components/icons/header/plus.svg'
import AlarmIcon from '../components/icons/header/alarm.svg'
import PlusPersonIcon from '../components/icons/header/plus_person.svg'
import SearchPeopleIcon from '../components/icons/header/search_person.svg'
import ChatListProfileIcon from '../components/graphic/chatList_Profile.png'
import ChatListBannerImage from '../components/graphic/ad_2.png'

import KakaoIcon from '../components/graphic/kakao.png'

// ── 방별 mock 메시지 ──────────────────────────────────────────────────────────

function getMockMessages(_roomId: string): PanelMessage[] {
  // 실제 구현에서는 roomId 별로 다른 메시지를 반환
  const base = Date.now()
  return [
    {
      id: 'm1',
      type: 'bot',
      text: '제주 동문시장에 대해 자세히 알려드리겠습니다. 제주 동문시장은 1945년 광복 직후 자연발생적으로 형성된 상설시장입니다.',
      createdAt: base - 1000 * 60 * 60 * 24 * 2,
    },
    {
      id: 'm2',
      type: 'user',
      text: '근처 맛집도 추천해줄 수 있어?',
      createdAt: base - 1000 * 60 * 60 * 24 * 2 + 60000,
    },
    {
      id: 'm3',
      type: 'bot',
      text: '동문시장 내부에 유명한 흑돼지 거리와 회센터가 있습니다. 시장 주변으로는 객주리조림, 오메기떡 등 향토음식점들이 모여 있어요.',
      createdAt: base - 1000 * 60 * 60 * 24 * 2 + 120000,
    },
  ]
}

// ── Mock 데이터 ────────────────────────────────────────────────────────────────

const MOCK_ROOMS: ChatRoom[] = [
  {
    id: '1',
    name: '일상/여행 1',
    avatar: '🌊',
    lastMessage: '제주 동문시장에 대해 자세히 알려드리겠습니다. 제주 동문시장 역사 및 …',
    timestamp: '2일 전',
    unread: 0,
    online: false,
  },
  {
    id: '2',
    name: '주말 캠핑 준비',
    avatar: '⛺',
    lastMessage: '체크리스트에 텐트랑 버너 넣어뒀어요. 날씨는 토요일 오후에 맑을 예정이에요.',
    timestamp: '오후 3:24',
    unread: 2,
    online: true,
  },
  {
    id: '3',
    name: '부산 맛집 투어',
    avatar: '🍜',
    lastMessage: '광안리 근처 해산물 맛집 3곳 정리해 드릴게요. 예약 가능한 곳 위주로요.',
    timestamp: '어제',
    unread: 0,
    online: false,
  },
  {
    id: '4',
    name: '출근 루틴',
    avatar: '☕',
    lastMessage: '내일 7시 20분 알람으로 맞춰 둘까요? 지하철 2호선은 7시 40분쯤 여유 있어요.',
    timestamp: '오전 8:12',
    unread: 1,
    online: true,
  },
  {
    id: '5',
    name: '가족 여행 — 강릉',
    avatar: '🏖️',
    lastMessage: '경포대 근처 숙소 후보 2곳 비교표 보내드렸어요. 주차 가능 여부도 표시했습니다.',
    timestamp: '3일 전',
    unread: 0,
    online: false,
  }
]

interface Friend {
  id: string
  name: string
  nickname: string
  emoji: string
}

const MOCK_FRIENDS: Friend[] = [
  { id: 'f1', name: 'Jutta', nickname: '엠마', emoji: '🐰' },
]

// ── Props (없음) ──────────────────────────────────────────────────────────────

type TopTab = 'chat' | 'friends'
type FriendTab = 'mutual' | 'recommend'

// ── 컴포넌트 ──────────────────────────────────────────────────────────────────

export default function ChatRoomListScreen() {
  const [topTab, setTopTab] = useState<TopTab>('chat')
  const [friendTab, setFriendTab] = useState<FriendTab>('recommend')
  // 패널 상태: 선택된 방 + 그 방의 메시지 + 로컬 input
  const [panelRoom, setPanelRoom] = useState<ChatRoom | null>(null)
  const [panelMessages, setPanelMessages] = useState<PanelMessage[]>([])
  const [panelInput, setPanelInput] = useState('')

  const openRoom = (room: ChatRoom) => {
    setPanelRoom(room)
    setPanelMessages(getMockMessages(room.id))
    setPanelInput('')
  }

  const closeRoom = () => {
    setPanelRoom(null)
  }

  const sendPanelMessage = () => {
    const text = panelInput.trim()
    if (!text) return
    setPanelMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, type: 'user', text, createdAt: Date.now() },
    ])
    setPanelInput('')
  }

  return (
    <div style={s.container}>
      {/* ── 상단 헤더 ─────────────────────────────── */}
      <div style={s.header}>
        <div style={s.tabsLeft}>
          <button
            style={topTab === 'chat' ? s.tabActive : s.tabInactive}
            onClick={() => setTopTab('chat')}
          >
            대화
          </button>
          <button
            style={topTab === 'friends' ? s.tabActive : s.tabInactive}
            onClick={() => setTopTab('friends')}
          >
            친구
          </button>
        </div>

        {/* 아이콘 */}
        <div style={s.headerIcons}>
          {topTab === 'chat' ? (
            <>
              <button style={s.iconBtn} aria-label="검색">
                <img src={SearchIcon} alt="search" style={s.icon} />
              </button>
              <button style={s.iconBtn} aria-label="새 대화">
                <img src={PluseIcon} alt="plus" style={s.icon} />
              </button>
              <button style={s.iconBtn} aria-label="알림">
                <img src={AlarmIcon} alt="alarm" style={s.icon} />
              </button>
            </>
          ) : (
            <>
              <button style={s.iconBtn} aria-label="친구 찾기">
                <img src={SearchPeopleIcon} alt="search people" style={s.icon} />
              </button>
              <button style={s.iconBtn} aria-label="친구 추가">
                <img src={PlusPersonIcon} alt="plus person" style={s.icon} />
              </button>
              <button style={s.iconBtn} aria-label="알림">
                <img src={AlarmIcon} alt="alarm" style={s.icon} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* ── 본문 ─────────────────────────────────── */}
      {topTab === 'chat' ? (
        <ChatTab rooms={MOCK_ROOMS} onSelectRoom={openRoom} />
      ) : (
        <FriendsTab
          activeTab={friendTab}
          onChangeTab={setFriendTab}
          friends={MOCK_FRIENDS}
        />
      )}

      {/* 채팅 내역 슬라이드 패널 — BottomNav 위로 덮어씀 */}
      <ChatDetailPanel
        isOpen={!!panelRoom}
        title={panelRoom?.name ?? ''}
        messages={panelMessages}
        botAvatar={roomBotAvatar}
        onClose={closeRoom}
        inputValue={panelInput}
        onInputChange={setPanelInput}
        onSend={sendPanelMessage}
      />
    </div>
  )
}

// ── 대화 탭 ────────────────────────────────────────────────────────────────────

function ChatTab({
  rooms,
  onSelectRoom,
}: {
  rooms: ChatRoom[]
  onSelectRoom: (room: ChatRoom) => void
}) {
  return (
    <div style={s.content}>
      {/* 상단 배너 카드 */}
      <div style={s.banner}>
       <img src={ChatListBannerImage} style={{ width: '100%', height: '100%' }} alt="banner" />
      </div>

      {/* 참여 중 섹션 */}
      <div style={s.sectionHeader}>
        참여 중 <span style={s.sectionCount}>{rooms.length}</span>
      </div>

      {/* 채팅방 목록 */}
      <div style={s.list}>
        {rooms.map((room) => (
          <div
            key={room.id}
            style={s.roomItem}
            onClick={() => onSelectRoom(room)}
          >
            <div style={s.roomAvatar}>
              <img src={ChatListProfileIcon} style={{ width: 52, height: 52 }} alt="room avatar" />
              {/* <img src={room.avatar} alt="room avatar" /> */}
            </div>
            <div style={s.roomInfo}>
              <div style={s.roomTopRow}>
                <span style={s.roomName}>{room.name}</span>
                <span style={s.roomTime}>{room.timestamp}</span>
              </div>
              <div style={s.lastMsg}>{room.lastMessage}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── 친구 탭 ────────────────────────────────────────────────────────────────────

function FriendsTab({
  activeTab,
  onChangeTab,
  friends,
}: {
  activeTab: FriendTab
  onChangeTab: (t: FriendTab) => void
  friends: Friend[]
}) {
  const mutualCount = friends.length
  return (
    <div style={s.content}>
      {/* 서브 탭 */}
      <div style={s.subTabs}>
        <button
          style={activeTab === 'mutual' ? s.subTabActive : s.subTabInactive}
          onClick={() => onChangeTab('mutual')}
        >
          서로 친구 <span style={s.subTabCount}>{mutualCount}</span>
        </button>
        <button
          style={activeTab === 'recommend' ? s.subTabActive : s.subTabInactive}
          onClick={() => onChangeTab('recommend')}
        >
          추천
        </button>
      </div>
      <div style={s.subTabDivider}>
        <div
          style={{
            ...s.subTabUnderline,
            left: activeTab === 'mutual' ? '0%' : '50%',
          }}
        />
      </div>

      {/* 콘텐츠 */}
      <div style={s.friendList}>
        {activeTab === 'mutual' ? (
          <>
            {friends.map((f) => (
              <div key={f.id} style={s.friendRow}>
                <div style={s.friendAvatar}>{f.emoji}</div>
                <div style={s.friendName}>
                  <strong>{f.name}</strong>
                  <span style={s.friendNickSep}> · </span>
                  <span style={s.friendNick}>{f.nickname}</span>
                </div>
              </div>
            ))}
            <ActionCard
              title="친구 초대하기"
              subtitle="함께할 친구를 더 찾아보세요."
              buttonLabel="초대하기"
            />
          </>
        ) : (
          <>
            <ActionCard
              title="카톡 친구 목록 보기"
              subtitle="함께할 친구를 더 찾아보세요."
              buttonLabel="목록 보기"
              icon={<img src={KakaoIcon} style={{ width: 22, height: 22 }} alt="search people" />}
            />
            <ActionCard
              title="친구 초대하기"
              subtitle="함께할 친구를 더 찾아보세요."
              buttonLabel="초대하기"
            />
          </>
        )}
      </div>
    </div>
  )
}

// ── 공통 액션 카드 ─────────────────────────────────────────────────────────────

function ActionCard({
  title,
  subtitle,
  buttonLabel,
  icon,
  iconBg,
}: {
  title: string
  subtitle: string
  buttonLabel: string
  icon?: React.ReactNode
  iconBg?: string
}) {
  return (
    <div style={s.actionCard}>
      <div style={s.actionTextWrap}>
        <div style={s.actionTitleRow}>
          {icon && (
            <span style={{ ...s.actionIcon, backgroundColor: iconBg ?? '#E5E7EB' }}>
              {icon}
            </span>
          )}
          <span style={s.actionTitle}>{title}</span>
        </div>
        <div style={s.actionSubtitle}>{subtitle}</div>
      </div>
      <button style={s.actionButton}>{buttonLabel}</button>
    </div>
  )
}

// ── 아이콘 SVG ─────────────────────────────────────────────────────────────────

const ICON_STROKE = '#2d3a55'

function NewChatIcon() {
  return (
    <></>
  )
}
function BellIcon() {
  return (
    <></>
  )
}
function PeopleSearchIcon() {
  return (
    <></>
  )
}
function PersonAddIcon() {
  return (
    <></>
  )
}

// ── 스타일 ────────────────────────────────────────────────────────────────────

const s: Record<string, React.CSSProperties> = {
  container: { display: 'flex', flexDirection: 'column', height: '100%', backgroundColor: '#ffffff', overflow: 'hidden' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 18px 10px', backgroundColor: '#ffffff', flexShrink: 0 },
  tabsLeft: { display: 'flex', gap: 14, alignItems: 'baseline' },
  tabActive: { background: 'none', border: 'none', padding: 0, color: '#1a1a1a', fontSize: 24, fontWeight: 800, letterSpacing: -0.5, cursor: 'pointer', fontFamily: 'inherit' },
  tabInactive: { background: 'none', border: 'none', padding: 0, color: '#c8cdd6', fontSize: 24, fontWeight: 800, letterSpacing: -0.5, cursor: 'pointer', fontFamily: 'inherit' },
  headerIcons: { display: 'flex', alignItems: 'center', gap: 4 },
  iconBtn: { background: 'none', border: 'none', padding: 4, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', WebkitTapHighlightColor: 'transparent' },
  content: { flex: 1, overflowY: 'auto', padding: '8px 16px 16px', display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 },
  banner: { position: 'relative', display: 'flex', alignItems: 'center', backgroundColor: '#EEF0FF', borderRadius: 16, gap: 12, overflow: 'hidden' },
  bannerTextWrap: { flex: 1, display: 'flex', flexDirection: 'column', gap: 4 },
  bannerTitle: { color: '#1a1a1a', fontSize: 16, fontWeight: 700, letterSpacing: -0.3 },
  bannerSubtitle: { color: '#6b7280', fontSize: 13, fontWeight: 500 },
  bannerEmoji: { fontSize: 36, flexShrink: 0 },
  bannerPager: { position: 'absolute', bottom: 8, right: 12, fontSize: 11, color: '#9aa5b8', fontWeight: 500 },
  sectionHeader: { color: '#1a1a1a', fontSize: 16, fontWeight: 700, padding: '8px 4px 0px' },
  sectionCount: { color: '#9aa5b8', fontWeight: 600, marginLeft: 4 },
  list: { display: 'flex', flexDirection: 'column' },
  roomItem: { display: 'flex', alignItems: 'center', padding: '12px 4px', gap: 14, cursor: 'pointer', WebkitTapHighlightColor: 'transparent' },
  roomAvatar: { width: 52, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0},
  roomInfo: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 },
  roomTopRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  roomName: { color: '#1a1a1a', fontSize: 15, fontWeight: 700, letterSpacing: -0.2 },
  roomTime: { color: '#9aa5b8', fontSize: 12, flexShrink: 0, fontWeight: 500 },
  lastMsg: { color: '#6b7280', fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', lineHeight: 1.4 },
  subTabs: { display: 'flex', position: 'relative' },
  subTabActive: { flex: 1, background: 'none', border: 'none', padding: '12px 0px 0px 0px', color: '#1a1a1a', fontSize: 15, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit' },
  subTabInactive: { flex: 1, background: 'none', border: 'none', padding: '12px 0px 0px 0px', color: '#9aa5b8', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' },
  subTabCount: { color: '#1a1a1a', fontWeight: 700, marginLeft: 2 },
  subTabDivider: { position: 'relative', height: 2, backgroundColor: '#e8eaf0', marginTop: -1 },
  subTabUnderline: { position: 'absolute', top: 0, width: '50%', height: 2, backgroundColor: '#1a1a1a', transition: 'left 0.22s cubic-bezier(0.22, 1, 0.36, 1)' },
  friendList: { display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 4 },
  friendRow: { display: 'flex', alignItems: 'center', gap: 12, padding: '8px 4px' },
  friendAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFE4F1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, flexShrink: 0 },
  friendName: { color: '#1a1a1a', fontSize: 15, fontWeight: 500 },
  friendNickSep: { color: '#c8cdd6', margin: '0 2px' },
  friendNick: { color: '#1a1a1a', fontWeight: 500 },
  actionCard: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#F3F4F8', borderRadius: 14, padding: '16px 18px', gap: 12 },
  actionTextWrap: { flex: 1, display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 },
  actionTitleRow: { display: 'flex', alignItems: 'center', gap: 8 },
  actionIcon: { width: 22, height: 22, borderRadius: 11, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 },
  actionTitle: { color: '#1a1a1a', fontSize: 15, fontWeight: 700, letterSpacing: -0.2 },
  actionSubtitle: { color: '#6b7280', fontSize: 13, fontWeight: 500 },
  actionButton: { background: '#1a1a1a', color: '#ffffff', border: 'none', borderRadius: 22, padding: '10px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', flexShrink: 0, WebkitTapHighlightColor: 'transparent' },
  icon: { width: 30, height: 30 },
}
