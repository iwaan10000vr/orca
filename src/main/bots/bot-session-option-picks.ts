// A model or option picked in one of a bot's own conversations belongs to that bot, not to the owner's chats.
import type { NativeChatSessionOptionSettingsMutation } from '../../shared/native-chat/input/native-chat-session-options'
import type { BotController } from './bot-controller'
import { botOfSession } from './bot-session-tabs'

type SessionLookup = Parameters<typeof botOfSession>[2]

/**
 * True when picks made in a bot's conversation (its Chat, a look-around, an automation run) belong
 * to that bot, so they never become the owner's default for every new chat. They are not saved as the
 * bot's launch: its launch still changes only when the owner sets it. False leaves them to the
 * owner's chat defaults.
 */
export async function keepSessionPicksOnBot(
  bots: Pick<BotController, 'enabled' | 'list'>,
  mutation: NativeChatSessionOptionSettingsMutation,
  host?: SessionLookup
): Promise<boolean> {
  if (mutation.type !== 'apply-picks' || !mutation.sessionId || !bots.enabled()) {
    return false
  }
  return botOfSession(bots, mutation.sessionId, host) !== null
}
