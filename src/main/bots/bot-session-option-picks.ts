// Picks made in one of a bot's own conversations stay out of the owner's chat defaults; the bot's launch changes only through an explicit launch setting (the bot's settings or `orca bot model`).
import type { NativeChatSessionOptionSettingsMutation } from '../../shared/native-chat/input/native-chat-session-options'
import type { BotController } from './bot-controller'
import { botOfSession } from './bot-session-tabs'

type SessionLookup = Parameters<typeof botOfSession>[2]

/**
 * True when picks made in a bot's conversation (its Chat, a look-around, an automation run) stay out
 * of the owner's chat defaults: they are not saved as the bot's launch, which changes only through an
 * explicit launch setting (the bot's settings or `orca bot model`). False leaves them to the owner's
 * chat defaults.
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
