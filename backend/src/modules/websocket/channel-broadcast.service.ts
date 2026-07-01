import type { WSContext } from 'hono/ws'

import type { WsResponse } from './utils/websocket-message'

export class ChannelBroadcastService {
  private readonly connections = new Map<number, Set<WSContext>>()
  private readonly connectionChannels = new Map<WSContext, Set<number>>()

  subscribe(channelId: number, connection: WSContext) {
    const connections = this.connections.get(channelId) ?? new Set<WSContext>()
    const channels = this.connectionChannels.get(connection) ?? new Set<number>()

    connections.add(connection)
    channels.add(channelId)

    this.connections.set(channelId, connections)
    this.connectionChannels.set(connection, channels)
  }

  unsubscribe(channelId: number, connection: WSContext) {
    const connections = this.connections.get(channelId)
    const channels = this.connectionChannels.get(connection)

    connections?.delete(connection)
    channels?.delete(channelId)

    if (connections?.size === 0)
      this.connections.delete(channelId)

    if (channels?.size === 0)
      this.connectionChannels.delete(connection)
  }

  unsubscribeFromAll(connection: WSContext) {
    const channels = this.connectionChannels.get(connection)
    if (!channels)
      return

    for (const channelId of channels)
      this.connections.get(channelId)?.delete(connection)

    for (const channelId of channels) {
      if (this.connections.get(channelId)?.size === 0)
        this.connections.delete(channelId)
    }

    this.connectionChannels.delete(connection)
  }

  broadcast(channelId: number, message: WsResponse<unknown>) {
    const connections = this.connections.get(channelId)
    if (!connections)
      return

    const serializedMessage = JSON.stringify(message)

    for (const connection of connections)
      connection.send(serializedMessage)
  }
}
