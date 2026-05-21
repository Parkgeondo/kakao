import React, { useState } from 'react'

interface ToggleProps {
  value: boolean
  onChange: (v: boolean) => void
}

function Toggle({ value, onChange }: ToggleProps) {
  return (
    <div
      style={{
        ...s.toggle,
        backgroundColor: value ? '#6366f1' : '#2d2d4e',
      }}
      onClick={() => onChange(!value)}
    >
      <div
        style={{
          ...s.toggleThumb,
          transform: value ? 'translateX(20px)' : 'translateX(2px)',
        }}
      />
    </div>
  )
}

interface SettingRowProps {
  icon: string
  label: string
  description?: string
  right?: React.ReactNode
  danger?: boolean
  onClick?: () => void
}

function SettingRow({ icon, label, description, right, danger, onClick }: SettingRowProps) {
  return (
    <div style={{ ...s.row, cursor: onClick ? 'pointer' : 'default' }} onClick={onClick}>
      <div
        style={{
          ...s.rowIcon,
          backgroundColor: danger ? 'rgba(239,68,68,0.12)' : 'rgba(99,102,241,0.12)',
        }}
      >
        <span style={{ fontSize: 18 }}>{icon}</span>
      </div>
      <div style={s.rowText}>
        <span style={{ ...s.rowLabel, color: danger ? '#f87171' : '#e2e8f0' }}>
          {label}
        </span>
        {description && (
          <span style={s.rowDesc}>{description}</span>
        )}
      </div>
      {right && <div style={s.rowRight}>{right}</div>}
      {onClick && !right && (
        <span style={s.chevron}>›</span>
      )}
    </div>
  )
}

function SectionLabel({ title }: { title: string }) {
  return <div style={s.sectionLabel}>{title}</div>
}

export default function SettingsScreen() {
  const [notifications, setNotifications] = useState(true)
  const [soundOn, setSoundOn] = useState(true)
  const [vibration, setVibration] = useState(false)
  const [darkMode, setDarkMode] = useState(true)
  const [showOnline, setShowOnline] = useState(true)

  return (
    <div style={s.container}>
      <div style={s.header}>
        <span style={s.headerTitle}>설정</span>
      </div>

      <div style={s.scroll}>
        {/* Profile Card */}
        <div style={s.profileCard}>
          <div style={s.profileAvatar}>K</div>
          <div style={s.profileInfo}>
            <span style={s.profileName}>카나나</span>
            <span style={s.profileStatus}>wksehs1999@gmail.com</span>
          </div>
          <div style={s.editProfileBtn}>수정</div>
        </div>

        {/* Notifications */}
        <SectionLabel title="알림" />
        <div style={s.section}>
          <SettingRow
            icon="🔔"
            label="푸시 알림"
            description="새 메시지 알림 받기"
            right={<Toggle value={notifications} onChange={setNotifications} />}
          />
          <SettingRow
            icon="🔊"
            label="알림 소리"
            right={<Toggle value={soundOn} onChange={setSoundOn} />}
          />
          <SettingRow
            icon="📳"
            label="진동"
            right={<Toggle value={vibration} onChange={setVibration} />}
          />
        </div>

        {/* Appearance */}
        <SectionLabel title="화면" />
        <div style={s.section}>
          <SettingRow
            icon="🌙"
            label="다크 모드"
            right={<Toggle value={darkMode} onChange={setDarkMode} />}
          />
          <SettingRow
            icon="🌐"
            label="언어"
            description="한국어"
            onClick={() => {}}
          />
          <SettingRow
            icon="🎨"
            label="테마 색상"
            description="인디고"
            onClick={() => {}}
          />
        </div>

        {/* Privacy */}
        <SectionLabel title="개인정보" />
        <div style={s.section}>
          <SettingRow
            icon="👁️"
            label="온라인 상태 표시"
            right={<Toggle value={showOnline} onChange={setShowOnline} />}
          />
          <SettingRow
            icon="🔒"
            label="비밀번호 변경"
            onClick={() => {}}
          />
          <SettingRow
            icon="📱"
            label="2단계 인증"
            description="보안 강화"
            onClick={() => {}}
          />
        </div>

        {/* 3D World */}
        <SectionLabel title="3D 월드" />
        <div style={s.section}>
          <SettingRow
            icon="🎮"
            label="컨트롤 감도"
            description="기본"
            onClick={() => {}}
          />
          <SettingRow
            icon="✨"
            label="그래픽 품질"
            description="고품질"
            onClick={() => {}}
          />
          <SettingRow
            icon="🌫️"
            label="안티앨리어싱"
            description="활성화됨"
            onClick={() => {}}
          />
        </div>

        {/* About */}
        <SectionLabel title="앱 정보" />
        <div style={s.section}>
          <SettingRow
            icon="ℹ️"
            label="버전"
            description="1.0.0"
          />
          <SettingRow
            icon="📄"
            label="이용약관"
            onClick={() => {}}
          />
          <SettingRow
            icon="🔐"
            label="개인정보처리방침"
            onClick={() => {}}
          />
        </div>

        {/* Logout */}
        <div style={s.section}>
          <SettingRow
            icon="🚪"
            label="로그아웃"
            danger
            onClick={() => {}}
          />
        </div>

        <div style={{ height: 24 }} />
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
    padding: '16px 20px 12px',
    backgroundColor: '#0f0f1a',
    flexShrink: 0,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 700,
    color: '#e2e8f0',
    letterSpacing: -0.5,
  },
  scroll: {
    flex: 1,
    overflowY: 'auto',
    padding: '0 16px',
  },
  profileCard: {
    display: 'flex',
    alignItems: 'center',
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: '16px 18px',
    marginBottom: 24,
    gap: 14,
  },
  profileAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#6366f1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#fff',
    fontSize: 20,
    fontWeight: 700,
    flexShrink: 0,
  },
  profileInfo: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
  },
  profileName: {
    color: '#e2e8f0',
    fontSize: 17,
    fontWeight: 700,
  },
  profileStatus: {
    color: '#64748b',
    fontSize: 12,
  },
  editProfileBtn: {
    color: '#818cf8',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    padding: '6px 12px',
    backgroundColor: 'rgba(99,102,241,0.1)',
    borderRadius: 8,
    WebkitTapHighlightColor: 'transparent',
  },
  sectionLabel: {
    color: '#475569',
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    paddingBottom: 8,
    paddingLeft: 4,
  },
  section: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    marginBottom: 24,
    overflow: 'hidden',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    padding: '13px 16px',
    gap: 12,
    borderBottom: '1px solid #1e1e3f',
    WebkitTapHighlightColor: 'transparent',
  },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rowText: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: 500,
  },
  rowDesc: {
    color: '#475569',
    fontSize: 12,
  },
  rowRight: {
    flexShrink: 0,
  },
  chevron: {
    color: '#475569',
    fontSize: 20,
    lineHeight: 1,
  },
  toggle: {
    width: 46,
    height: 26,
    borderRadius: 13,
    position: 'relative',
    cursor: 'pointer',
    transition: 'background-color 0.25s',
    flexShrink: 0,
  },
  toggleThumb: {
    position: 'absolute',
    top: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#fff',
    transition: 'transform 0.25s',
    boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
  },
}
