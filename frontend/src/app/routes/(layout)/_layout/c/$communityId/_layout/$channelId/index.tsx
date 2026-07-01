import { createFileRoute, redirect } from '@tanstack/react-router'
import { ArrowUpIcon, DotIcon, HashIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import z from 'zod'

import type { GetChannelsByChannelIdMessagesResponse } from '@/generated/types.gen'

import { I18nText } from '@/components/i18n'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { Typography } from '@/components/ui/typography'
import { getChannelsByChannelIdOptions } from '@/generated/@tanstack/react-query.gen'
import { getChannelsByChannelIdMessages } from '@/generated/sdk.gen'
import { channelChatWebsocket } from '@/lib/channel-chat-websocket'
import { queryClient } from '@/lib/query-client'
import { cn } from '@/utils'

import { useChannelPage } from './-hooks/use-channel-page'
import { MAX_MESSAGE_LENGTH } from './-hooks/use-channel-page/constants'
import { hydrateActiveChannelChatSession } from './-store/session'

const RouteParamsSchema = z.object({
  communityId: z.coerce.number().int().positive(),
  channelId: z.coerce.number().int().positive(),
})

export const Route = createFileRoute('/(layout)/_layout/c/$communityId/_layout/$channelId/')({
  component: ChannelPage,
  params: RouteParamsSchema,
  loader: async ({ params: { communityId, channelId }, preload }) => {
    try {
      const [{ channel }, initialPage] = await Promise.all([
        queryClient.ensureQueryData(getChannelsByChannelIdOptions({
          path: { channelId },
          meta: { toast: false },
        })),
        getChannelsByChannelIdMessages({
          path: { channelId },
          query: { limit: 50 },
          responseStyle: 'data',
          throwOnError: true,
          meta: { toast: false },
        }) as unknown as Promise<GetChannelsByChannelIdMessagesResponse>,
      ])

      hydrateActiveChannelChatSession(channel.id, initialPage.messages, initialPage.hasMore)

      if (!preload)
        channelChatWebsocket.subscribeChannel(channel.id)

      return { channelName: channel.name }
    }
    catch {
      throw redirect({
        to: '/c/$communityId',
        params: { communityId },
      })
    }
  },
  head: ({ loaderData }) => ({ meta: [{ title: `#${loaderData?.channelName}` }] }),
})

function ChannelPage() {
  const { state, queries, mutations, refs, functions, features } = useChannelPage()

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col">
      <div className="flex h-14 items-center border-b border-border px-3">
        <div className="flex items-center gap-2">
          <HashIcon className="size-6" />
          <Typography>
            {queries.channel.data.channel.name}
          </Typography>
        </div>

        {queries.channel.data.channel.description && (
          <>
            <DotIcon className="text-muted-foreground" />
            <Typography className="max-w-sm truncate" variant="caption">
              {queries.channel.data.channel.description}
            </Typography>
          </>
        )}
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={refs.messagesContainerRef}
          onScroll={functions.handleMessagesScroll}
          className="
            no-scrollbar flex h-full flex-col overflow-y-auto px-4 pt-4 pb-28
          "
        >
          {!!state.messages.length && (
            <div
              className={cn(
                'shrink-0',
                state.isLoadingOlderMessages && `
                  flex h-6 items-center justify-center
                `,
                !state.isLoadingOlderMessages && 'h-px',
              )}
            >
              {state.isLoadingOlderMessages && (
                <Spinner className="text-muted-foreground" />
              )}
            </div>
          )}

          {!!state.messages.length && (
            <div className="flex flex-col gap-5">
              {state.messages.map(message => (
                <div
                  key={message.id}
                  className={cn(
                    'group flex gap-3',
                    (message.sending || message.failed) && 'opacity-70',
                  )}
                >
                  <div className="
                    flex size-10 shrink-0 items-center justify-center
                    rounded-full bg-muted text-sm font-medium text-foreground
                  "
                  >
                    {message.avatarFallback}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Typography className="text-sm font-semibold">
                        {message.author}
                      </Typography>
                      <Typography className="text-[11px]" variant="caption">
                        {message.messageTime}
                      </Typography>

                      {message.sending && (
                        <Typography className="text-[11px]" variant="caption">
                          <I18nText id="channel-chat.message.sending" />
                        </Typography>
                      )}

                      {message.failed && (
                        <Typography className="text-[11px] text-destructive" variant="caption">
                          <I18nText id="channel-chat.message.failed" />
                        </Typography>
                      )}

                      {!message.sending && !message.failed && message.isEdited && (
                        <Typography className="text-[11px]" variant="caption">
                          <I18nText id="channel-chat.message.edited" />
                        </Typography>
                      )}

                      {message.canShowActions && (
                        <div className="
                          ml-auto flex items-center gap-1 opacity-0
                          transition-opacity
                          group-focus-within:opacity-100
                          group-hover:opacity-100
                        "
                        >
                          <Button
                            size="xs"
                            type="button"
                            variant="ghost"
                            className="h-auto px-1.5 py-1 text-muted-foreground"
                            onClick={() => functions.handleEditMessageOpen(message.serverId!)}
                          >
                            <PencilIcon className="size-3.5" />
                            <I18nText id="button.edit" />
                          </Button>

                          <Button
                            size="xs"
                            type="button"
                            variant="ghost"
                            className="
                              h-auto px-1.5 py-1 text-destructive
                              hover:text-destructive
                            "
                            onClick={() => functions.handleDeleteMessageRequest(message.serverId!)}
                          >
                            <Trash2Icon className="size-3.5" />
                            <I18nText id="button.delete" />
                          </Button>
                        </div>
                      )}
                    </div>

                    {state.editingMessageId === message.serverId && (
                      <div className="mt-2 space-y-2">
                        <Textarea
                          autoFocus
                          value={state.editingMessageDraft}
                          onChange={event => functions.handleEditingMessageDraftChange(event.target.value)}
                          onKeyDown={functions.handleEditMessageKeyDown}
                          rows={3}
                          maxLength={MAX_MESSAGE_LENGTH}
                          className="
                            min-h-24 resize-y px-3 py-2 text-sm shadow-none
                          "
                        />

                        <div className="flex items-center justify-between gap-2">
                          <Typography className="text-[11px]" variant="caption">
                            {`${state.editingMessageDraft.trim().length}/${MAX_MESSAGE_LENGTH}`}
                          </Typography>

                          <div className="flex items-center gap-2">
                            <Button
                              size="xs"
                              type="button"
                              variant="ghost"
                              disabled={mutations.updateMessage.isPending}
                              onClick={functions.handleEditMessageCancel}
                            >
                              <I18nText id="button.cancel" />
                            </Button>

                            <Button
                              size="xs"
                              type="button"
                              disabled={!state.canSubmitEditedMessage}
                              onClick={functions.handleEditMessageSubmit}
                            >
                              <I18nText id="button.save" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {state.editingMessageId !== message.serverId && (
                      <Typography className="
                        text-sm/6 wrap-break-word whitespace-pre-wrap
                      "
                      >
                        {message.content}
                      </Typography>
                    )}

                    {state.deletingMessageId === message.serverId && (
                      <div className="
                        mt-2 flex flex-wrap items-center justify-between gap-2
                        rounded-md border border-destructive/20 bg-destructive/5
                        px-3 py-2
                      "
                      >
                        <Typography className="text-xs text-muted-foreground">
                          <I18nText id="channel-chat.message.delete-confirmation" />
                        </Typography>

                        <div className="flex items-center gap-2">
                          <Button
                            size="xs"
                            type="button"
                            variant="ghost"
                            disabled={mutations.deleteMessage.isPending}
                            onClick={functions.handleDeleteMessageCancel}
                          >
                            <I18nText id="button.cancel" />
                          </Button>

                          <Button
                            size="xs"
                            type="button"
                            variant="destructive"
                            disabled={mutations.deleteMessage.isPending}
                            onClick={() => functions.handleDeleteMessageSubmit(message.serverId!)}
                          >
                            <I18nText id="button.delete" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {!state.messages.length && (
            <div className="flex min-h-full items-end px-2 pb-2">
              <div className="max-w-2xl space-y-3">
                <div className="
                  flex size-20 items-center justify-center rounded-2xl border
                  border-border bg-muted/50
                "
                >
                  <HashIcon className="size-10" />
                </div>

                <Typography className="text-4xl font-semibold" tag="h1">
                  <I18nText
                    id="channel-chat.empty.title"
                    values={{ channelName: queries.channel.data.channel.name }}
                  />
                </Typography>

                <Typography className="text-base text-muted-foreground">
                  <I18nText
                    id="channel-chat.empty.description"
                    values={{ channelName: queries.channel.data.channel.name }}
                  />
                </Typography>

                {queries.channel.data.channel.description && (
                  <Typography className="text-sm text-muted-foreground">
                    {queries.channel.data.channel.description}
                  </Typography>
                )}
              </div>
            </div>
          )}

          <div ref={refs.messagesEndRef} className="h-1 shrink-0 scroll-mb-28" />
        </div>

        <form
          className="absolute inset-x-4 bottom-4"
          onSubmit={(event) => {
            event.preventDefault()
            features.input.submitMessage()
          }}
        >
          <div
            className="
              rounded-md border border-border bg-popover p-2 shadow-sm
              backdrop-blur-sm
              supports-backdrop-filter:bg-popover/95
            "
          >
            <div className="flex items-start gap-2">
              <Textarea
                ref={features.input.textareaRef}
                value={features.input.draft}
                onChange={event => features.input.setDraft(event.target.value)}
                onKeyDown={features.input.handleMessageKeyDown}
                className="
                  min-h-9 flex-1 resize-none border-none bg-transparent! px-2
                  py-1.5 shadow-none
                  focus-visible:ring-0
                "
                rows={1}
                maxLength={MAX_MESSAGE_LENGTH}
                placeholder={features.i18n.t('channel-chat.input.placeholder', { channelName: queries.channel.data.channel.name })}
              />

              <Button size="icon-sm" type="submit" disabled={!features.input.canSendMessage}>
                <ArrowUpIcon className="size-4" />
                <span className="sr-only">
                  <I18nText id="button.send" />
                </span>
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
