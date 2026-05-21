export interface ChatRoom {
  id: string
  name: string
  avatar: string
  lastMessage: string
  timestamp: string
  unread: number
  online: boolean
}

export interface Message {
  id: string
  senderId: string
  senderName: string
  text: string
  timestamp: string
  isMine: boolean
}

export type Screen = 'rooms' | 'chat' | 'scene' | 'settings' | 'nana'
