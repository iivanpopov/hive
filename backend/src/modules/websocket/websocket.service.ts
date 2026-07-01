import type { Context } from 'hono'
import type { WSEvents } from 'hono/ws'

import type { User } from '@/db/tables/users'
import type { DrizzleDatabase } from '@/db/utils'
import type { Env } from '@/lib/factory'
import type { MessagesService } from '@/modules/messages/messages.service'

import { ApiException } from '@/lib/api-exception'
import { pino } from '@/lib/pino'

import type { ChannelBroadcastService } from './channel-broadcast.service'

import { CreateMessageSchema } from './schema/create-message.schema'
import { SubscribeChannelSchema, UnsubscribeChannelSchema } from './schema/subscribe-channel.schema'
import { EventMessageHandler } from './utils/event-message-handler'
import { CreatedMessageResponse, WsEventType } from './utils/websocket-message'

export class WebsocketService {
  constructor(
    private readonly db: DrizzleDatabase,
    private readonly messagesService: MessagesService,
    private readonly channelBroadcastService: ChannelBroadcastService,
  ) { }

  private async ensureChannelMember(channelId: number, userId: number) {
    const membership = await this.db.query.communityMembers.findFirst({
      where: {
        community: {
          channels: {
            id: channelId,
          },
        },
        userId,
      },
    })

    if (!membership)
      throw ApiException.NotFound('Not a community member', 'NOT_A_MEMBER')
  }

  private onClose(): WSEvents<unknown>['onClose'] {
    return (_event, ws) => {
      this.channelBroadcastService.unsubscribeFromAll(ws)
    }
  }

  private onMessage(user: User): WSEvents<unknown>['onMessage'] {
    return async (event, ws) => {
      const handler = new EventMessageHandler()
        .handle(
          WsEventType.SUBSCRIBE_CHANNEL,
          SubscribeChannelSchema,
          async (data) => {
            await this.ensureChannelMember(data.channelId, user.id)
            this.channelBroadcastService.subscribe(data.channelId, ws)
          },
        )
        .handle(
          WsEventType.UNSUBSCRIBE_CHANNEL,
          UnsubscribeChannelSchema,
          (data) => {
            this.channelBroadcastService.unsubscribe(data.channelId, ws)
          },
        )
        .handle(
          WsEventType.CREATE_MESSAGE,
          CreateMessageSchema,
          async (data) => {
            await this.ensureChannelMember(data.channelId, user.id)

            const message = await this.messagesService.createMessage(
              { channelId: data.channelId },
              { content: data.content },
              user,
            )
            pino.info(`Message created: ${message.id}`)
            this.channelBroadcastService.broadcast(
              data.channelId,
              new CreatedMessageResponse(message, data.clientId),
            )
          },
        )
        .onMessageEvent(event, ws)

      return handler
    }
  }

  handle(c: Context<Env>): WSEvents {
    const user = c.get('user')

    return {
      onClose: this.onClose(),
      onMessage: this.onMessage(user),
    }
  }
}
