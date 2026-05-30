import React, { useState } from 'react'
import ChatRoomListScreen from './screens/ChatRoomListScreen'
import SettingsScreen from './screens/SettingsScreen'
import NanaScreen from './screens/NanaScreen'
import { Screen } from './types'
import homeIcon from './components/icons/home.svg'
import roomsIcon from './components/icons/rooms.svg'
import settingIcon from './components/icons/setting.svg'
import homeIcon_selected from './components/icons/home_selected.svg'
import roomsIcon_selected from './components/icons/rooms_selected.svg'
import settingIcon_selected from './components/icons/setting_selected.svg'

const NAV_TABS: { id: Screen; label: string; icon: string; iconSelected: string }[] = [
  { id: 'nana', label: '나나', icon: homeIcon, iconSelected: homeIcon_selected },
  { id: 'rooms', label: '채팅', icon: roomsIcon, iconSelected: roomsIcon_selected },
  { id: 'settings', label: '설정', icon: settingIcon, iconSelected: settingIcon_selected },
]

export default function App() {
  const [activeTab, setActiveTab] = useState<Screen>('nana')

  // 모든 스크린을 항상 마운트하고 display 로 표시 토글.
  // 이유: NanaScreen 은 WebGL Canvas + GLB 로드 + 애니메이션 mixer 가 무겁고,
  //      탭마다 마운트/언마운트하면 WebGL 컨텍스트 재생성·모델 재로드로 불안정해짐.
  const screenWrapper = (active: boolean): React.CSSProperties => ({
    display: active ? 'flex' : 'none',
    flexDirection: 'column',
    flex: 1,
    minHeight: 0,
  })

  return (
    <div style={s.root}>
      <div style={s.content}>
        <div style={screenWrapper(activeTab === 'nana')}>
          <NanaScreen />
        </div>
        <div style={screenWrapper(activeTab === 'rooms')}>
          <ChatRoomListScreen />
        </div>
        <div style={screenWrapper(activeTab === 'settings')}>
          <SettingsScreen />
        </div>
      </div>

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
              style={s.navTab}
              onClick={() => setActiveTab(tab.id)}
            >
              <img src={isActive ? tab.iconSelected : tab.icon} alt={tab.label} style={s.navIcon} />
            </div>
          )
        })}
      </nav>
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
