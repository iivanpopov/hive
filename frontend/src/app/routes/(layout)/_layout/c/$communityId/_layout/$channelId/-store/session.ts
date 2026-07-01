import { createStore } from '@/utils'

export interface ChannelChatServerMessage {
  id: number
  channelId: number
  userId: number
  content: string
  createdAt: string
  updatedAt: string
}

export type ChannelChatDeliveryStatus = 'sent' | 'sending' | 'failed'

export interface ActiveChannelChatSessionMessage {
  localId: string
  serverId?: number
  channelId: number
  userId: number
  content: string
  createdAt: string
  updatedAt: string
  deliveryStatus: ChannelChatDeliveryStatus
}

interface ChannelChatSessionState {
  messages: Array<ActiveChannelChatSessionMessage>
  hasOlderMessages: boolean
  isLoadingOlderMessages: boolean
  draft: string
}

interface ActiveChannelChatSessionState {
  sessions: Partial<Record<number, ChannelChatSessionState>>
}

interface CreateSendingChannelChatMessageParams {
  channelId: number
  userId: number
  content: string
  clientId: string
  timestamp: string
}

const EMPTY_ACTIVE_CHANNEL_CHAT_MESSAGES: Array<ActiveChannelChatSessionMessage> = []

const EMPTY_CHANNEL_CHAT_SESSION: ChannelChatSessionState = {
  messages: EMPTY_ACTIVE_CHANNEL_CHAT_MESSAGES,
  hasOlderMessages: false,
  isLoadingOlderMessages: false,
  draft: '',
}

const EMPTY_ACTIVE_CHANNEL_CHAT_SESSION: ActiveChannelChatSessionState = {
  sessions: {},
}

const activeChannelChatSessionStore = createStore<ActiveChannelChatSessionState>(
  EMPTY_ACTIVE_CHANNEL_CHAT_SESSION,
)

function dedupeActiveChannelChatMessages(messages: Array<ActiveChannelChatSessionMessage>) {
  const seenLocalIds = new Set<string>()
  const seenServerIds = new Set<number>()

  return messages.filter((message) => {
    if (seenLocalIds.has(message.localId))
      return false

    seenLocalIds.add(message.localId)

    if (message.serverId == null)
      return true

    if (seenServerIds.has(message.serverId))
      return false

    seenServerIds.add(message.serverId)
    return true
  })
}

function getActiveChannelChatSession(
  state: ActiveChannelChatSessionState,
  channelId: number,
) {
  return state.sessions[channelId]
}

function createActiveChannelChatSession(
  session?: Partial<ChannelChatSessionState>,
): ChannelChatSessionState {
  return {
    ...EMPTY_CHANNEL_CHAT_SESSION,
    ...session,
  }
}

function hasActiveChannelChatServerMessage(
  messages: Array<ActiveChannelChatSessionMessage>,
  serverId: number,
) {
  return messages.some(message => message.serverId === serverId)
}

export function createSentChannelChatMessage(
  message: ChannelChatServerMessage,
  localId = `server:${message.id}`,
): ActiveChannelChatSessionMessage {
  return {
    localId,
    serverId: message.id,
    channelId: message.channelId,
    userId: message.userId,
    content: message.content,
    createdAt: message.createdAt,
    updatedAt: message.updatedAt,
    deliveryStatus: 'sent',
  }
}

export function isActiveChannelChatMessageEdited(message: Pick<ActiveChannelChatSessionMessage, 'createdAt' | 'updatedAt'>) {
  return message.createdAt !== message.updatedAt
}

export function createSendingChannelChatMessage({
  channelId,
  userId,
  content,
  clientId,
  timestamp,
}: CreateSendingChannelChatMessageParams): ActiveChannelChatSessionMessage {
  return {
    localId: clientId,
    serverId: undefined,
    channelId,
    userId,
    content,
    createdAt: timestamp,
    updatedAt: timestamp,
    deliveryStatus: 'sending',
  }
}

export function mapChannelChatServerMessagesToSessionMessages(
  messages: Array<ChannelChatServerMessage>,
) {
  return [...messages].reverse().map(message => createSentChannelChatMessage(message))
}

export function getOldestChannelChatServerMessageId(
  messages: Array<ActiveChannelChatSessionMessage>,
) {
  return messages.find(message => message.serverId != null)?.serverId
}

export function useActiveChannelChatMessages(channelId: number) {
  return activeChannelChatSessionStore.use(
    state => getActiveChannelChatSession(state, channelId)?.messages ?? EMPTY_ACTIVE_CHANNEL_CHAT_MESSAGES,
  )
}

export function useActiveChannelChatDraft(channelId: number) {
  return activeChannelChatSessionStore.use(
    state => getActiveChannelChatSession(state, channelId)?.draft ?? '',
  )
}

export function useActiveChannelChatHasOlderMessages(channelId: number) {
  return activeChannelChatSessionStore.use(
    state => getActiveChannelChatSession(state, channelId)?.hasOlderMessages ?? false,
  )
}

export function useActiveChannelChatIsLoadingOlderMessages(channelId: number) {
  return activeChannelChatSessionStore.use(
    state => getActiveChannelChatSession(state, channelId)?.isLoadingOlderMessages ?? false,
  )
}

export function hydrateActiveChannelChatSession(
  channelId: number,
  serverMessages: Array<ChannelChatServerMessage>,
  hasOlderMessages: boolean,
) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, channelId)
    const nextMessages = mapChannelChatServerMessagesToSessionMessages(serverMessages)
    const localMessages = currentSession
      ? currentSession.messages.filter(message => message.deliveryStatus !== 'sent')
      : EMPTY_ACTIVE_CHANNEL_CHAT_MESSAGES

    return {
      sessions: {
        ...state.sessions,
        [channelId]: createActiveChannelChatSession({
          messages: dedupeActiveChannelChatMessages([...nextMessages, ...localMessages]),
          hasOlderMessages,
          isLoadingOlderMessages: false,
          draft: currentSession?.draft ?? '',
        }),
      },
    }
  })
}

export function prependActiveChannelChatPage(
  channelId: number,
  serverMessages: Array<ChannelChatServerMessage>,
  hasOlderMessages: boolean,
) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, channelId)
    const nextMessages = mapChannelChatServerMessagesToSessionMessages(serverMessages)

    return {
      sessions: {
        ...state.sessions,
        [channelId]: createActiveChannelChatSession({
          ...currentSession,
          messages: dedupeActiveChannelChatMessages([
            ...nextMessages,
            ...(currentSession?.messages ?? EMPTY_ACTIVE_CHANNEL_CHAT_MESSAGES),
          ]),
          hasOlderMessages,
          isLoadingOlderMessages: false,
        }),
      },
    }
  })
}

export function appendOutgoingChannelChatMessage(
  message: ActiveChannelChatSessionMessage,
) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, message.channelId)

    return {
      sessions: {
        ...state.sessions,
        [message.channelId]: createActiveChannelChatSession({
          ...currentSession,
          messages: [...(currentSession?.messages ?? EMPTY_ACTIVE_CHANNEL_CHAT_MESSAGES), message],
        }),
      },
    }
  })
}

export function receiveChannelChatMessage(
  message: ChannelChatServerMessage,
  clientId?: string,
) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, message.channelId)

    if (!currentSession)
      return state

    if (clientId) {
      const confirmedMessageIndex = currentSession.messages.findIndex(
        existingMessage => existingMessage.localId === clientId,
      )

      if (confirmedMessageIndex !== -1) {
        const nextMessages = [...currentSession.messages]
        nextMessages[confirmedMessageIndex] = createSentChannelChatMessage(message, clientId)

        return {
          sessions: {
            ...state.sessions,
            [message.channelId]: {
              ...currentSession,
              messages: dedupeActiveChannelChatMessages(nextMessages),
            },
          },
        }
      }
    }

    if (hasActiveChannelChatServerMessage(currentSession.messages, message.id))
      return state

    return {
      sessions: {
        ...state.sessions,
        [message.channelId]: {
          ...currentSession,
          messages: [...currentSession.messages, createSentChannelChatMessage(message)],
        },
      },
    }
  })
}

export function updateActiveChannelChatMessage(message: ChannelChatServerMessage) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, message.channelId)

    if (!currentSession)
      return state

    const messageIndex = currentSession.messages.findIndex(existingMessage => existingMessage.serverId === message.id)
    if (messageIndex === -1)
      return state

    const nextMessages = [...currentSession.messages]
    nextMessages[messageIndex] = {
      ...nextMessages[messageIndex],
      serverId: message.id,
      userId: message.userId,
      content: message.content,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
      deliveryStatus: 'sent',
    }

    return {
      sessions: {
        ...state.sessions,
        [message.channelId]: {
          ...currentSession,
          messages: nextMessages,
        },
      },
    }
  })
}

export function removeActiveChannelChatMessage(channelId: number, messageId: number) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, channelId)

    if (!currentSession)
      return state

    const nextMessages = currentSession.messages.filter(message => message.serverId !== messageId)
    if (nextMessages.length === currentSession.messages.length)
      return state

    return {
      sessions: {
        ...state.sessions,
        [channelId]: {
          ...currentSession,
          messages: nextMessages,
        },
      },
    }
  })
}

export function markChannelChatMessageFailed(channelId: number, localId: string) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, channelId)

    if (!currentSession)
      return state

    const messageIndex = currentSession.messages.findIndex(message => message.localId === localId)
    if (messageIndex === -1)
      return state

    if (currentSession.messages[messageIndex]?.deliveryStatus !== 'sending')
      return state

    const nextMessages = [...currentSession.messages]
    nextMessages[messageIndex] = {
      ...nextMessages[messageIndex],
      deliveryStatus: 'failed',
    }

    return {
      sessions: {
        ...state.sessions,
        [channelId]: {
          ...currentSession,
          messages: nextMessages,
        },
      },
    }
  })
}

export function setActiveChannelChatDraft(channelId: number, draft: string) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, channelId)

    return {
      sessions: {
        ...state.sessions,
        [channelId]: createActiveChannelChatSession({
          ...currentSession,
          draft,
        }),
      },
    }
  })
}

export function setActiveChannelChatLoadingOlder(
  channelId: number,
  isLoadingOlderMessages: boolean,
) {
  activeChannelChatSessionStore.set((state) => {
    const currentSession = getActiveChannelChatSession(state, channelId)

    return {
      sessions: {
        ...state.sessions,
        [channelId]: createActiveChannelChatSession({
          ...currentSession,
          isLoadingOlderMessages,
        }),
      },
    }
  })
}

export function clearActiveChannelChatSession(channelId?: number) {
  activeChannelChatSessionStore.set((state) => {
    if (channelId == null)
      return EMPTY_ACTIVE_CHANNEL_CHAT_SESSION

    if (!state.sessions[channelId])
      return state

    const { [channelId]: _deletedSession, ...sessions } = state.sessions
    return { sessions }
  })
}
