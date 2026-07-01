import type { KeyboardEvent } from 'react'

import { useParams, useRouteContext } from '@tanstack/react-router'
import { useLayoutEffect, useRef } from 'react'

import { useTextareaAutosize } from '@/hooks'
import { channelChatWebsocket, channelChatWebsocketStore } from '@/lib/channel-chat-websocket'

import {
  appendOutgoingChannelChatMessage,
  createSendingChannelChatMessage,
  markChannelChatMessageFailed,
  setActiveChannelChatDraft,
  useActiveChannelChatDraft,
} from '../../-store/session'
import { MAX_MESSAGE_LENGTH } from './constants'
import { clearPendingMessageTimeout, schedulePendingMessageTimeout } from './lib/pending-message-timeouts'

export function useChannelPageInput() {
  const channelId = useParams({
    from: '/(layout)/_layout/c/$communityId/_layout/$channelId/',
    select: params => params.channelId,
  })
  const { user } = useRouteContext({ from: '__root__' })
  const draft = useActiveChannelChatDraft(channelId)
  const websocketStatus = channelChatWebsocketStore.use(state => state.status)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const textareaAutosize = useTextareaAutosize(textareaRef)

  useLayoutEffect(() => {
    textareaAutosize.set(draft)
  }, [draft])

  const setDraft = (nextDraft: string) => {
    setActiveChannelChatDraft(channelId, nextDraft)
  }

  const submitMessage = () => {
    const content = draft.trim()

    if (!content || content.length > MAX_MESSAGE_LENGTH || websocketStatus !== 'connected')
      return

    const clientId = crypto.randomUUID()
    const optimisticTimestamp = new Date().toISOString()

    appendOutgoingChannelChatMessage(createSendingChannelChatMessage({
      channelId,
      userId: user!.id,
      content,
      clientId,
      timestamp: optimisticTimestamp,
    }))

    schedulePendingMessageTimeout(channelId, clientId)
    setDraft('')

    if (!channelChatWebsocket.createMessage({ channelId, clientId, content })) {
      clearPendingMessageTimeout(clientId)
      markChannelChatMessageFailed(channelId, clientId)
    }
  }

  const handleMessageKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey)
      return

    event.preventDefault()
    submitMessage()
  }

  const canSendMessage = !!draft.trim() && draft.trim().length <= MAX_MESSAGE_LENGTH && websocketStatus === 'connected'

  return {
    draft,
    canSendMessage,
    textareaRef,
    handleMessageKeyDown,
    setDraft,
    submitMessage,
  }
}
