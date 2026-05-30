/**
 * SettingsScreen — "더보기" 화면
 *
 * 구성: 헤더(더보기 + 종 아이콘) → 프로필 → 계정 정보 카드 → 설정 카드
 */
import React from 'react'
import alarmIcon from '../components/icons/header/alarm.svg'

// ── 데이터 ────────────────────────────────────────────────────────────────────

interface SettingItem {
  label: string
  value?: string
}

const SETTING_ITEMS: SettingItem[] = [
  { label: '개인/보안' },
  { label: '알림' },
  { label: '친구' },
  { label: '관심 키워드' },
  { label: '데이터 연동' },
  { label: '앱 관리', value: '최신 버전' },
]

const ACCOUNT_EMAIL = 'user1120@gmail.com'
const PROFILE_NAME  = '사용자'
const PROFILE_HANDLE = '@union_love252'

// ── 컴포넌트 ──────────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  return (
    <div style={s.container}>
      {/* ── 헤더 ───────────────────────────────────── */}
      <div style={s.header}>
        <span style={s.headerTitle}>더보기</span>
        <button style={s.iconBtn} aria-label="알림">
          <img src={alarmIcon} alt="alarm" style={s.icon} />
        </button>
      </div>

      {/* ── 스크롤 영역 ────────────────────────────── */}
      <div style={s.scroll}>
        {/* 프로필 */}
        <div style={s.profileRow}>
          <div style={s.avatar}>
            <PersonSilhouette />
          </div>
          <div style={s.profileTextWrap}>
            <div style={s.profileNameRow}>
              <span style={s.profileName}>{PROFILE_NAME}</span>
              <span style={s.profileChevron}>
                <ChevronRight size={18} />
              </span>
            </div>
            <span style={s.profileHandle}>{PROFILE_HANDLE}</span>
          </div>
        </div>

        {/* 계정 정보 */}
        <div style={s.card}>
          <div style={s.cardTitle}>계정 정보</div>
          <div style={s.row}>
            <span style={s.rowLabel}>계정</span>
            <div style={s.rowRight}>
              <span style={s.kakaoBadge}>
                <KakaoTalkIcon />
              </span>
              <span style={s.rowValue}>{ACCOUNT_EMAIL}</span>
              <ChevronRight size={16} />
            </div>
          </div>
        </div>

        {/* 설정 */}
        <div style={s.card}>
          <div style={s.cardTitle}>설정</div>
          {SETTING_ITEMS.map((item) => (
            <div key={item.label} style={s.row}>
              <span style={s.rowLabel}>{item.label}</span>
              <div style={s.rowRight}>
                {item.value && <span style={s.rowValue}>{item.value}</span>}
                <ChevronRight size={16} />
              </div>
            </div>
          ))}
        </div>

        <div style={{ height: 24 }} />
      </div>
    </div>
  )
}

// ── 아이콘 ────────────────────────────────────────────────────────────────────

function BellIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#2d3a55" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  )
}

function ChevronRight({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#c8cdd6" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

function PersonSilhouette() {
  // 피치 아바타 안의 흰색 사람 실루엣
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="#ffffff">
      <circle cx="24" cy="18" r="7" />
      <path d="M11 40c0-7.2 5.8-13 13-13s13 5.8 13 13v2H11v-2z" />
    </svg>
  )
}

function KakaoTalkIcon() {
  // 카톡 노란 배지 안의 검정 말풍선
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="#1a1a1a">
      <path d="M12 4C6.5 4 2 7.6 2 12c0 2.8 1.8 5.2 4.6 6.6L5.4 22l3.6-2.3c1 .2 2 .3 3 .3 5.5 0 10-3.6 10-8s-4.5-8-10-8z" />
    </svg>
  )
}

// ── 스타일 ────────────────────────────────────────────────────────────────────

const s: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    backgroundColor: '#ffffff',
    overflow: 'hidden',
  },
  // 헤더
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 18px 10px',
    backgroundColor: '#ffffff',
    flexShrink: 0,
  },
  headerTitle: {
    color: '#1a1a1a',
    fontSize: 24,
    fontWeight: 800,
    letterSpacing: -0.5,
  },
  iconBtn: {
    background: 'none',
    border: 'none',
    padding: 4,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    WebkitTapHighlightColor: 'transparent',
  },
  // 스크롤 영역
  scroll: {
    flex: 1,
    overflowY: 'auto',
    padding: '0 16px',
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
  },
  // 프로필
  profileRow: {
    display: 'flex',
    alignItems: 'center',
    padding: '12px 4px 18px',
    gap: 16,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 18,
    backgroundColor: '#FFCBA4',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  profileTextWrap: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  profileNameRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  profileName: {
    color: '#1a1a1a',
    fontSize: 20,
    fontWeight: 800,
    letterSpacing: -0.3,
  },
  profileChevron: {
    display: 'flex',
    alignItems: 'center',
  },
  profileHandle: {
    color: '#9aa5b8',
    fontSize: 14,
    fontWeight: 500,
  },
  // 카드
  card: {
    backgroundColor: '#F4F5FA',
    borderRadius: 14,
    padding: '16px 4px',
    display: 'flex',
    flexDirection: 'column',
  },
  cardTitle: {
    color: '#1a1a1a',
    fontSize: 15,
    fontWeight: 700,
    letterSpacing: -0.2,
    padding: '14px 16px 6px',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '14px 16px',
    gap: 8,
    cursor: 'pointer',
    WebkitTapHighlightColor: 'transparent',
  },
  rowLabel: {
    color: '#1a1a1a',
    fontSize: 15,
    fontWeight: 500,
    letterSpacing: -0.2,
  },
  rowRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  rowValue: {
    color: '#6b7280',
    fontSize: 14,
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  // 카톡 뱃지
  kakaoBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FEE500',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
}
