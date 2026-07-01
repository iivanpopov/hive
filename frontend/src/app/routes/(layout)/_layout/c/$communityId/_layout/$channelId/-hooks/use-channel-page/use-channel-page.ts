import type { KeyboardEvent } from 'react'

import { useMutation, useSuspenseQuery } from '@tanstack/react-query'
import { useParams, useRouteContext } from '@tanstack/react-router'
import { useEffect, useMemo, useRef, useState } from 'react'

import { deleteMessagesByMessageIdMutation, getChannelsByChannelIdOptions, getCommunitiesByCommunityIdMembersOptions, patchMessagesByMessageIdMutation } from '@/generated/@tanstack/react-query.gen'
import { channelChatWebsocket } from '@/lib/channel-chat-websocket'
import { useI18n } from '@/providers/i18n-provider'

import {
  clearActiveChannelChatSession,
  isActiveChannelChatMessageEdited,
  removeActiveChannelChatMessage,
  updateActiveChannelChatMessage,
  useActiveChannelChatIsLoadingOlderMessages,
  useActiveChannelChatMessages,
} from '../../-store/session'
import { MAX_MESSAGE_LENGTH } from './constants'
import { useChannelPageAutoScroll } from './use-channel-page-auto-scroll'
import { useChannelPageInput } from './use-channel-page-input'
import { useChannelPagePagination } from './use-channel-page-pagination'

interface ChannelPageMessage {
  id: string
  serverId?: number
  userId: number
  author: string
  avatarFallback: string
  content: string
  messageTime: string
  sending: boolean
  failed: boolean
  isEdited: boolean
  canShowActions: boolean
}

export function useChannelPage() {
  const { communityId, channelId } = useParams({
    from: '/(layout)/_layout/c/$communityId/_layout/$channelId/',
  })
  const { user } = useRouteContext({ from: '__root__' })
  const i18n = useI18n()

  const channelQuery = useSuspenseQuery(getChannelsByChannelIdOptions({
    path: { channelId },
  }))
  const membersQuery = useSuspenseQuery(getCommunitiesByCommunityIdMembersOptions({
    path: { communityId },
  }))

  const messages = useActiveChannelChatMessages(channelId)
  const isLoadingOlderMessages = useActiveChannelChatIsLoadingOlderMessages(channelId)
  const [editingMessageId, setEditingMessageId] = useState<number | null>(null)
  const [editingMessageDraft, setEditingMessageDraft] = useState('')
  const [deletingMessageId, setDeletingMessageId] = useState<number | null>(null)

  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const input = useChannelPageInput()
  const pagination = useChannelPagePagination(messagesContainerRef)
  const autoScroll = useChannelPageAutoScroll({ messagesContainerRef, messagesEndRef })

  const updateMessageMutation = useMutation(patchMessagesByMessageIdMutation())
  const deleteMessageMutation = useMutation(deleteMessagesByMessageIdMutation())

  const editedMessage = useMemo(() => {
    if (editingMessageId == null)
      return null

    return messages.find(message => message.serverId === editingMessageId) ?? null
  }, [editingMessageId, messages])

  const canSubmitEditedMessage = !!editedMessage
    && editingMessageDraft.trim().length > 0
    && editingMessageDraft.trim().length <= MAX_MESSAGE_LENGTH
    && editingMessageDraft.trim() !== editedMessage.content
    && !updateMessageMutation.isPending

  const viewMessages = useMemo<Array<ChannelPageMessage>>(() => {
    const membersById = new Map(membersQuery.data.members.map(member => [member.id, member]))

    return messages.map((message) => {
      const member = membersById.get(message.userId)
      const author = member?.name ?? member?.username ?? 'Unknown user'

      return {
        id: message.localId,
        serverId: message.serverId,
        userId: message.userId,
        author,
        avatarFallback: author.at(0)?.toUpperCase() ?? '?',
        content: message.content,
        messageTime: new Date(message.createdAt).toLocaleTimeString(i18n.locale, {
          hour: '2-digit',
          minute: '2-digit',
        }),
        sending: message.deliveryStatus === 'sending',
        failed: message.deliveryStatus === 'failed',
        isEdited: isActiveChannelChatMessageEdited(message),
        canShowActions: message.userId === user!.id
          && message.serverId != null
          && message.deliveryStatus !== 'sending'
          && message.deliveryStatus !== 'failed'
          && editingMessageId !== message.serverId
          && deletingMessageId !== message.serverId,
      }
    })
  }, [messages, membersQuery.data.members, i18n.locale, user!.id, editingMessageId, deletingMessageId])

  const handleEditMessageCancel = () => {
    setEditingMessageId(null)
    setEditingMessageDraft('')
  }

  const handleDeleteMessageCancel = () => {
    setDeletingMessageId(null)
  }

  useEffect(() => {
    handleEditMessageCancel()
    handleDeleteMessageCancel()
  }, [channelId])

  useEffect(() => {
    if (editingMessageId != null && !editedMessage)
      handleEditMessageCancel()

    if (deletingMessageId != null && !messages.some(message => message.serverId === deletingMessageId))
      handleDeleteMessageCancel()
  }, [editingMessageId, deletingMessageId, editedMessage, messages])

  useEffect(() => () => {
    channelChatWebsocket.unsubscribeChannel(channelId)
    clearActiveChannelChatSession(channelId)
  }, [channelId])

  const handleMessagesScroll = () => {
    autoScroll.handleMessagesScroll()
    pagination.handleMessagesScroll()
  }

  const handleEditMessageOpen = (messageId: number) => {
    const message = messages.find(candidate => candidate.serverId === messageId)

    if (!message || message.deliveryStatus !== 'sent' || message.userId !== user!.id)
      return

    handleDeleteMessageCancel()
    setEditingMessageId(messageId)
    setEditingMessageDraft(message.content)
  }

  const handleDeleteMessageRequest = (messageId: number) => {
    const message = messages.find(candidate => candidate.serverId === messageId)

    if (!message || message.deliveryStatus !== 'sent' || message.userId !== user!.id)
      return

    handleEditMessageCancel()
    setDeletingMessageId(messageId)
  }

  const handleEditMessageSubmit = async () => {
    if (editingMessageId == null || !editedMessage)
      return

    const content = editingMessageDraft.trim()

    if (!content || content.length > MAX_MESSAGE_LENGTH || updateMessageMutation.isPending)
      return

    if (content === editedMessage.content) {
      handleEditMessageCancel()
      return
    }

    try {
      const result = await updateMessageMutation.mutateAsync({
        path: { messageId: editingMessageId },
        body: { content },
      })

      updateActiveChannelChatMessage(result.message)
      handleEditMessageCancel()
    }
    catch {}
  }

  const handleEditingMessageDraftChange = (value: string) => {
    setEditingMessageDraft(value)
  }

  const handleEditMessageKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      handleEditMessageCancel()
    }

    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      void handleEditMessageSubmit()
    }
  }

  const handleDeleteMessageSubmit = async (messageId: number) => {
    const message = messages.find(candidate => candidate.serverId === messageId)

    if (!message || message.deliveryStatus !== 'sent' || message.userId !== user!.id || deleteMessageMutation.isPending)
      return

    try {
      await deleteMessageMutation.mutateAsync({
        path: { messageId },
      })

      removeActiveChannelChatMessage(message.channelId, messageId)
      handleDeleteMessageCancel()

      if (editingMessageId === messageId)
        handleEditMessageCancel()
    }
    catch {}
  }

  return {
    state: {
      editingMessageId,
      editingMessageDraft,
      deletingMessageId,
      canSubmitEditedMessage,
      isLoadingOlderMessages,
      messages: viewMessages,
    },
    queries: {
      channel: channelQuery,
      members: membersQuery,
    },
    mutations: {
      updateMessage: updateMessageMutation,
      deleteMessage: deleteMessageMutation,
    },
    refs: {
      messagesContainerRef,
      messagesEndRef,
    },
    functions: {
      handleMessagesScroll,
      handleEditMessageKeyDown,
      handleEditMessageOpen,
      handleEditMessageCancel,
      handleEditingMessageDraftChange,
      handleEditMessageSubmit,
      handleDeleteMessageRequest,
      handleDeleteMessageCancel,
      handleDeleteMessageSubmit,
    },
    features: {
      i18n,
      input,
    },
  }
}
