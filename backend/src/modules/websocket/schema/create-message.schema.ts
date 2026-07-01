import z from 'zod'

import { validationConfig } from '@/config'
import { IdSchema } from '@/shared/zod'

export const CreateMessageSchema = z.object({
  channelId: IdSchema,
  clientId: z.string().uuid().optional(),
  content: z.string()
    .min(validationConfig.minMessageContent)
    .max(validationConfig.maxMessageContent),
})
