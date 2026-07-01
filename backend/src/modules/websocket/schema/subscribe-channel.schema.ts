import z from 'zod'

import { IdSchema } from '@/shared/zod'

export const SubscribeChannelSchema = z.object({
  channelId: IdSchema,
})

export const UnsubscribeChannelSchema = z.object({
  channelId: IdSchema,
})
