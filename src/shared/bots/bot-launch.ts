import * as z from 'zod'
import { lazyZodSchema } from '../schema/lazy-zod-schema'
import { readAgentSessionExecutionOptions } from '../agent-session/options/protocol/agent-session-execution-options'
import { OptionKey } from '../rpc-contract/agent-launch/agent-launch-settings-params'
import { parseStructuredLaunchSeedOptions } from '../native-chat/input/session-options/native-chat-session-option-defaults'
import { AGENT_CHAT_PERMISSION_MODE_OPTION_ID } from '../agent-launch/permissions/agent-chat-permission-mode'

const ChoiceValue = lazyZodSchema(() =>
  z
    .string()
    .min(1)
    .max(512)
    .refine((value) => !value.includes('\0'))
)

/** The model and session options (effort, fast mode…) the owner picked for the bot's agent; each of its
 *  new chats starts on them. Absent, its chats start on the native chat defaults. Belongs to `agent`:
 *  changing the agent drops it. Permission stays in the bot's own `permissionMode`. */
export const BotLaunchSchema = lazyZodSchema(() =>
  z
    .object({
      model: ChoiceValue.optional(),
      options: z
        .record(OptionKey, ChoiceValue)
        .refine((value) => Object.keys(value).length <= 32)
        .optional()
    })
    .strict()
    // Values a chat's send would refuse never save, so a saved launch cannot refuse every chat it starts.
    .refine(
      (launch) =>
        readAgentSessionExecutionOptions({
          ...launch.options,
          ...(launch.model ? { model: launch.model } : {})
        }) !== null,
      'Invalid launch choice'
    )
)

export type BotLaunch = z.infer<typeof BotLaunchSchema>

/** The bot's launch as a new chat's seed options, or undefined when nothing seedable is picked.
 *  Values are the picker's encoded strings (fast mode is "true"), as a saved seed's are. */
export function botLaunchSeedOptions(
  launch: (Pick<BotLaunch, 'model'> & { options?: Readonly<Record<string, string>> }) | undefined
): Record<string, string> | undefined {
  const { [AGENT_CHAT_PERMISSION_MODE_OPTION_ID]: _permission, ...seed } =
    parseStructuredLaunchSeedOptions({
      ...launch?.options,
      ...(launch?.model ? { model: launch.model } : {})
    }) ?? {}
  return Object.keys(seed).length ? seed : undefined
}

/** What a bot keeps from the agent picker: only the seedable choices made, so everything else
 *  follows the native chat defaults. */
export function botLaunchFromChoices(choices: {
  model?: string
  options?: Readonly<Record<string, string>>
}): BotLaunch | undefined {
  const { model, ...options } = botLaunchSeedOptions(choices) ?? {}
  if (!model && !Object.keys(options).length) {
    return undefined
  }
  return { ...(model ? { model } : {}), ...(Object.keys(options).length ? { options } : {}) }
}
