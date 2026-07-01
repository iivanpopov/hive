import { markChannelChatMessageFailed } from '../../../-store/session'

const MESSAGE_ACK_TIMEOUT = 10_000
const pendingMessageTimeouts = new Map<string, {
  channelId: number
  timeoutId: number
}>()

export function getPendingMessageChannelId(clientId?: string) {
  if (!clientId)
    return undefined

  return pendingMessageTimeouts.get(clientId)?.channelId
}

export function clearPendingMessageTimeout(clientId?: string) {
  if (!clientId)
    return

  const pendingTimeout = pendingMessageTimeouts.get(clientId)
  if (!pendingTimeout)
    return

  clearTimeout(pendingTimeout.timeoutId)
  pendingMessageTimeouts.delete(clientId)
}

export function clearPendingMessageTimeouts() {
  pendingMessageTimeouts.forEach(({ timeoutId }) => clearTimeout(timeoutId))
  pendingMessageTimeouts.clear()
}

export function schedulePendingMessageTimeout(channelId: number, clientId: string) {
  clearPendingMessageTimeout(clientId)

  const timeoutId = setTimeout(() => {
    pendingMessageTimeouts.delete(clientId)
    markChannelChatMessageFailed(channelId, clientId)
  }, MESSAGE_ACK_TIMEOUT)

  pendingMessageTimeouts.set(clientId, { channelId, timeoutId })
}
