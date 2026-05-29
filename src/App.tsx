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
import homeIcon_selected from './components/icons/home_selected.svg'
import roomsIcon_selected from './components/icons/rooms_selected.svg'
import ilandIcon_selected from './components/icons/iland_selected.svg'
import settingIcon_selected from './components/icons/setting_selected.svg'

const NAV_TABS: { id: Screen; label: string; icon: string; iconSelected: string }[] = [
  { id: 'nana', label: '나나', icon: homeIcon, iconSelected: homeIcon_selected },
  { id: 'rooms', label: '채팅', icon: roomsIcon, iconSelected: roomsIcon_selected },
  // { id: 'scene', label: '3D 월드', icon: ilandIcon, iconSelected: ilandIcon_selected },
  { id: 'settings', label: '설정', icon: settingIcon, iconSelected: settingIcon_selected },
]

export default function App() {
  const [activeTab, setActiveTab] = useState<Screen>('nana')
  const [selectedRoom, setSelectedRoom] = useState<ChatRoom | null>(null)

  const handleSelectRoom = (room: ChatRoom) => {
    setSelectedRoom(room)
    setActiveTab('chat')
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
                style={{ ...s.navTab }}
                onClick={() => setActiveTab(tab.id)}
              >
                <img src={isActive ? tab.iconSelected : tab.icon} alt={tab.label} style={s.navIcon} />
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
    padding: '0px 20px',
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
