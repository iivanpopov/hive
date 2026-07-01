import type { RefObject } from 'react'

import { useParams } from '@tanstack/react-router'
import { useLayoutEffect, useRef } from 'react'

import type { GetChannelsByChannelIdMessagesResponse } from '@/generated/types.gen'

import { getChannelsByChannelIdMessages } from '@/generated/sdk.gen'
import { useLatest } from '@/hooks'

import {
  getOldestChannelChatServerMessageId,
  prependActiveChannelChatPage,
  setActiveChannelChatLoadingOlder,
  useActiveChannelChatHasOlderMessages,
  useActiveChannelChatIsLoadingOlderMessages,
  useActiveChannelChatMessages,
} from '../../-store/session'

const MESSAGES_PAGE_SIZE = 50
const TOP_LOAD_THRESHOLD = 24

interface ScrollRestoreState {
  scrollHeight: number
  scrollTop: number
}

export function useChannelPagePagination(messagesContainerRef: RefObject<HTMLDivElement | null>) {
  const channelId = useParams({
    from: '/(layout)/_layout/c/$communityId/_layout/$channelId/',
    select: params => params.channelId,
  })
  const messages = useActiveChannelChatMessages(channelId)
  const hasOlderMessages = useActiveChannelChatHasOlderMessages(channelId)
  const isLoadingOlderMessages = useActiveChannelChatIsLoadingOlderMessages(channelId)
  const activeChannelId = useLatest(channelId)
  const pendingScrollRestoreRef = useRef<ScrollRestoreState | null>(null)

  useLayoutEffect(() => {
    pendingScrollRestoreRef.current = null
  }, [channelId])

  useLayoutEffect(() => {
    const pendingScrollRestore = pendingScrollRestoreRef.current
    const container = messagesContainerRef.current

    if (!pendingScrollRestore || !container)
      return

    container.scrollTop = container.scrollHeight - pendingScrollRestore.scrollHeight + pendingScrollRestore.scrollTop
    pendingScrollRestoreRef.current = null
  }, [messages])

  const handleMessagesScroll = async () => {
    const container = messagesContainerRef.current

    if (!container || container.scrollTop > TOP_LOAD_THRESHOLD)
      return

    const oldestServerMessageId = getOldestChannelChatServerMessageId(messages)

    if (!container || isLoadingOlderMessages || !hasOlderMessages || oldestServerMessageId == null)
      return

    pendingScrollRestoreRef.current = {
      scrollHeight: container.scrollHeight,
      scrollTop: container.scrollTop,
    }
    setActiveChannelChatLoadingOlder(channelId, true)

    try {
      const response = await getChannelsByChannelIdMessages({
        path: { channelId },
        query: {
          limit: MESSAGES_PAGE_SIZE,
          before: oldestServerMessageId,
        },
        responseStyle: 'data',
        throwOnError: true,
      }) as unknown as GetChannelsByChannelIdMessagesResponse

      if (activeChannelId.ref.current !== channelId) {
        pendingScrollRestoreRef.current = null
        return
      }

      prependActiveChannelChatPage(channelId, response.messages, response.hasMore)

      if (response.messages.length === 0)
        pendingScrollRestoreRef.current = null
    }
    catch {
      pendingScrollRestoreRef.current = null

      if (activeChannelId.ref.current === channelId)
        setActiveChannelChatLoadingOlder(channelId, false)
    }
  }

  return { handleMessagesScroll }
}
