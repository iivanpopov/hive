import z from 'zod'

import type { ChannelChatServerMessage } from '@/app/routes/(layout)/_layout/c/$communityId/_layout/$channelId/-store/session'

import {
  clearPendingMessageTimeout,
  getPendingMessageChannelId,
} from '@/app/routes/(layout)/_layout/c/$communityId/_layout/$channelId/-hooks/use-channel-page/lib/pending-message-timeouts'
import {
  markChannelChatMessageFailed,
  receiveChannelChatMessage,
  removeActiveChannelChatMessage,
  updateActiveChannelChatMessage,
} from '@/app/routes/(layout)/_layout/c/$communityId/_layout/$channelId/-store/session'
import { env } from '@/config/env'
import { createStore } from '@/utils'

export type ChannelChatWebsocketStatus = 'idle' | 'connecting' | 'connected' | 'disconnected'

export const channelChatWebsocketStore = createStore<{
  status: ChannelChatWebsocketStatus
}>({
  status: 'idle',
})

const ServerMessageSchema = z.object({
  id: z.number(),
  channelId: z.number(),
  userId: z.number(),
  content: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
}) satisfies z.ZodType<ChannelChatServerMessage>

const CreateMessagePayloadSchema = z.object({
  clientId: z.string().optional(),
  message: ServerMessageSchema,
})

const DeleteMessagePayloadSchema = z.object({
  messageId: z.number(),
  channelId: z.number(),
})

const FailedMessagePayloadSchema = z.object({
  clientId: z.string().optional(),
})

function getChannelChatWebsocketUrl() {
  const url = new URL('/ws', env.apiUrl)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'

  return url.toString()
}

function parseMessage(data: string) {
  try {
    return JSON.parse(data) as {
      type?: string
      payload?: unknown
      timestamp?: number
    }
  }
  catch {
    return null
  }
}

class ChannelChatWebsocket {
  private socket: WebSocket | null = null
  private reconnectTimeoutId: number | null = null
  private connectionVersion = 0
  private readonly subscribedChannelIds = new Set<number>()

  private setStatus(status: ChannelChatWebsocketStatus) {
    channelChatWebsocketStore.set({ status })
  }

  private send(type: string, payload: unknown) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN)
      return false

    this.socket.send(JSON.stringify({
      type,
      payload,
      timestamp: Date.now(),
    }))

    return true
  }

  private syncSubscriptions() {
    for (const channelId of this.subscribedChannelIds)
      this.send('SUBSCRIBE_CHANNEL', { channelId })
  }

  private clearReconnectTimeout() {
    if (this.reconnectTimeoutId == null)
      return

    clearTimeout(this.reconnectTimeoutId)
    this.reconnectTimeoutId = null
  }

  private scheduleReconnect() {
    if (this.subscribedChannelIds.size === 0 || this.reconnectTimeoutId != null)
      return

    this.reconnectTimeoutId = setTimeout(() => {
      this.reconnectTimeoutId = null
      this.connect()
    }, 1_000)
  }

  private handleIncomingMessage(rawData: string) {
    const rawMessage = parseMessage(rawData)

    switch (rawMessage?.type) {
      case 'CREATE_MESSAGE': {
        const { success, data } = CreateMessagePayloadSchema.safeParse(rawMessage.payload)
        if (!success)
          return

        clearPendingMessageTimeout(data.clientId)
        receiveChannelChatMessage(data.message, data.clientId)
        return
      }

      case 'UPDATE_MESSAGE': {
        const { success, data } = ServerMessageSchema.safeParse(rawMessage.payload)
        if (!success)
          return

        updateActiveChannelChatMessage(data)
        return
      }

      case 'DELETE_MESSAGE': {
        const { success, data } = DeleteMessagePayloadSchema.safeParse(rawMessage.payload)
        if (!success)
          return

        removeActiveChannelChatMessage(data.channelId, data.messageId)
        return
      }

      case 'ERROR':
      case 'INVALID_PAYLOAD': {
        const parsed = FailedMessagePayloadSchema.safeParse(rawMessage.payload)
        if (!parsed.success || !parsed.data.clientId)
          return

        const channelId = getPendingMessageChannelId(parsed.data.clientId)
        if (channelId == null)
          return

        clearPendingMessageTimeout(parsed.data.clientId)
        markChannelChatMessageFailed(channelId, parsed.data.clientId)
      }
    }
  }

  private connect() {
    if (
      this.socket
      && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    ) {
      return
    }

    this.clearReconnectTimeout()

    const connectionVersion = ++this.connectionVersion
    const socket = new WebSocket(getChannelChatWebsocketUrl())

    this.socket = socket
    this.setStatus('connecting')

    socket.addEventListener('open', () => {
      if (this.connectionVersion !== connectionVersion)
        return

      this.setStatus('connected')
      this.syncSubscriptions()
    })

    socket.addEventListener('message', (event) => {
      if (this.connectionVersion !== connectionVersion || typeof event.data !== 'string')
        return

      this.handleIncomingMessage(event.data)
    })

    socket.addEventListener('close', () => {
      if (this.connectionVersion !== connectionVersion)
        return

      this.socket = null
      this.setStatus('disconnected')
      this.scheduleReconnect()
    })

    socket.addEventListener('error', () => {
      if (this.connectionVersion !== connectionVersion)
        return

      this.setStatus('disconnected')
    })
  }

  subscribeChannel(channelId: number) {
    if (this.subscribedChannelIds.has(channelId))
      return

    this.subscribedChannelIds.add(channelId)

    if (this.socket?.readyState === WebSocket.OPEN)
      this.send('SUBSCRIBE_CHANNEL', { channelId })

    this.connect()
  }

  unsubscribeChannel(channelId: number) {
    if (!this.subscribedChannelIds.delete(channelId))
      return

    this.send('UNSUBSCRIBE_CHANNEL', { channelId })
  }

  disconnect() {
    this.subscribedChannelIds.clear()
    this.clearReconnectTimeout()
    this.connectionVersion += 1
    this.socket?.close()
    this.socket = null
    this.setStatus('idle')
  }

  createMessage(payload: { channelId: number, clientId: string, content: string }) {
    return this.send('CREATE_MESSAGE', payload)
  }
}

export const channelChatWebsocket = new ChannelChatWebsocket()
