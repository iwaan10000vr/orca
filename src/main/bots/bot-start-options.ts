// The model and options a bot's new conversation starts on.
import type { Bot } from '../../shared/bot-types'
import { botLaunchSeedOptions } from '../../shared/bots/bot-launch'
import {
  explicitStructuredLaunchSeedOptions,
  structuredLaunchSeedOptions
} from '../../shared/native-chat/input/session-options/native-chat-session-option-defaults'

type LaunchSettings = Parameters<typeof explicitStructuredLaunchSeedOptions>[0]

/**
 * The bot's own launch comes first. A conversation the owner opens keeps the chat defaults otherwise.
 * Background work (Look around, tidy-up, an automation's new conversation) resolves the model in this
 * order: the bot's own launch model, then the owner's explicit default for the agent (Settings >
 * Agents), then the full new-chat default (which includes the model remembered from the owner's last
 * chat pick), and only then the agent's own default. A launch that sets only options keeps them over
 * that default.
 */
export function botStartOptions(
  settings: () => LaunchSettings,
  bot: Pick<Bot, 'agent' | 'launch'>,
  background: boolean
): Record<string, string> {
  const own = botLaunchSeedOptions(bot.launch)
  if (!background || own?.model) {
    return own ?? {}
  }
  const resolved = settings()
  const explicit = explicitStructuredLaunchSeedOptions(resolved, bot.agent)
  if (explicit?.model) {
    return { ...explicit, ...own }
  }
  // Settings > Agents has no model of its own: keep the model the new chat would start on, minus
  // the permission mode, which belongs to the bot's own permissionMode.
  const seeded = botLaunchSeedOptions({
    options: structuredLaunchSeedOptions(resolved, bot.agent)
  })
  return { ...seeded, ...explicit, ...own }
}
