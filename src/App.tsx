import React, { useState } from 'react'
import ChatRoomListScreen from './screens/ChatRoomListScreen'
import ChatScreen from './screens/ChatScreen'
import ThreeScene from './screens/ThreeScene'
import SettingsScreen from './screens/SettingsScreen'
import NanaScreen from './screens/NanaScreen'
import { ChatRoom, Screen } from './types'
import homeIcon from './components/icons/home.svg'
import roomsIcon from './components/icons/rooms.svg'
import ilandIcon from './components/icons/iland.svg'
import settingIcon from './components/icons/setting.svg'

const NAV_TABS: { id: Screen; label: string; icon: string }[] = [
  { id: 'nana', label: '나나', icon: homeIcon },
  { id: 'rooms', label: '채팅', icon: roomsIcon },
  { id: 'scene', label: '3D 월드', icon: ilandIcon },
  { id: 'settings', label: '설정', icon: settingIcon },
]

export default function App() {
  const [activeTab, setActiveTab] = useState<Screen>('nana')
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null)

  const handleSelectRoom = (room: ChatRoom) => {
    setSelectedRoom(room)
    setActiveTab('chat')
    console.log('selectedRoom', room)
  }

  const handleBack = () => {
    setActiveTab('rooms')
  }

  const showBottomNav = activeTab !== 'chat'

  return (
    <div style={s.root}>
      <div style={s.content}>
        {activeTab === 'rooms' && (
          <ChatRoomListScreen onSelectRoom={handleSelectRoom} />
        )}
        {activeTab === 'chat' && selectedRoom && (
          <ChatScreen room={selectedRoom} onBack={handleBack} />
        )}
        {activeTab === 'scene' && <ThreeScene />}
        {activeTab === 'settings' && <SettingsScreen />}
        {activeTab === 'nana' && <NanaScreen />}
      </div>

      {showBottomNav && (
        <nav
          style={{
            ...s.bottomNav,
            borderTop: activeTab !== 'nana' ? '1px solid #F5F5F5' : undefined,
          }}
        >
          {NAV_TABS.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <div
                key={tab.id}
                style={{ ...s.navTab, opacity: isActive ? 1 : 0.45 }}
                onClick={() => setActiveTab(tab.id)}
              >
                <img src={tab.icon} alt={tab.label} style={s.navIcon} />
              </div>
            )
          })}
        </nav>
      )}
    </div>
  )
}

const s: Record<string, React.CSSProperties> = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    height: '100dvh',
    maxWidth: 430,
    margin: '0 auto',
    backgroundColor: '#0f0f1a',
    position: 'relative',
    overflow: 'hidden',
    fontFamily: "'Pretendard', 'Apple SD Gothic Neo', system-ui, sans-serif",
  },
  content: {
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    minHeight: 0,
  },
  bottomNav: {
    display: 'flex',
    backgroundColor: '#FFFFFF',
    paddingBottom: 'env(safe-area-inset-bottom, 8px)',
    flexShrink: 0,
  },
  navTab: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '10px 0 18px',
    cursor: 'pointer',
    userSelect: 'none',
    WebkitTapHighlightColor: 'transparent',
  },
  navIcon: { width: 30, height: 30, display: 'block' },
}
