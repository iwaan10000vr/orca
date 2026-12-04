import { expect, it, vi } from 'vitest'
import type { NativeChatSessionOptionSettingsMutation } from '../../shared/native-chat/input/native-chat-session-options'
import { makeTestBot } from '../../shared/bots/bot.test-fixture'
import type { BotController } from './bot-controller'
import type { botOfSession } from './bot-session-tabs'
import { keepSessionPicksOnBot } from './bot-session-option-picks'

const BOT_CHAT = 'orca_session_id:11111111-1111-4111-8111-111111111111'
const OWNER_CHAT = 'orca_session_id:22222222-2222-4222-8222-222222222222'

type SessionLookup = Parameters<typeof botOfSession>[2]

function sessionLookup(workspaceId: string, sessionId: string): SessionLookup {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: botOfSession reads only deps.store.getConversation.
  return {
    deps: {
      store: {
        getConversation: (id: string) => (id === sessionId ? { location: { workspaceId } } : null)
      }
    }
  } as unknown as SessionLookup
}

function fakeBots() {
  const update = vi.fn(async () => makeTestBot())
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: keepSessionPicksOnBot reads only enabled and list; update counts its calls.
  const bots = {
    enabled: () => true,
    list: () => [makeTestBot({ folderWorkspaceId: 'w1' })],
    update
  } as unknown as Pick<BotController, 'enabled' | 'list' | 'update'>
  return { bots, update }
}

function applyPicks(
  agent: NativeChatSessionOptionSettingsMutation['agent'],
  sessionId: string
): NativeChatSessionOptionSettingsMutation {
  return {
    type: 'apply-picks',
    agent,
    sessionId,
    picks: [{ modelId: 'gpt-6.2-sol', optionId: 'model', value: 'gpt-6.2-sol' }]
  }
}

it('keeps picks made in a bot chat on the bot without saving its launch', async () => {
  const { bots, update } = fakeBots()
  const kept = await keepSessionPicksOnBot(
    bots,
    applyPicks('codex', BOT_CHAT),
    sessionLookup('folder:w1', BOT_CHAT)
  )
  expect(kept).toBe(true)
  expect(update).not.toHaveBeenCalled()
})

it('leaves picks made outside a bot chat to the owner defaults', async () => {
  const { bots, update } = fakeBots()
  const kept = await keepSessionPicksOnBot(
    bots,
    applyPicks('codex', OWNER_CHAT),
    sessionLookup('folder:other', OWNER_CHAT)
  )
  expect(kept).toBe(false)
  expect(update).not.toHaveBeenCalled()
})

it('ignores mutations other than apply-picks', async () => {
  const { bots, update } = fakeBots()
  const kept = await keepSessionPicksOnBot(
    bots,
    {
      type: 'clear-model-if-missing',
      agent: 'codex',
      availableModelIds: ['gpt-6.2-terra']
    },
    sessionLookup('folder:w1', BOT_CHAT)
  )
  expect(kept).toBe(false)
  expect(update).not.toHaveBeenCalled()
})

it('ignores apply-picks without a session id', async () => {
  const { bots, update } = fakeBots()
  const kept = await keepSessionPicksOnBot(bots, applyPicks('codex', ''))
  expect(kept).toBe(false)
  expect(update).not.toHaveBeenCalled()
})

it('keeps picks for another agent in the bot chat on the bot, not the owner', async () => {
  const { bots, update } = fakeBots()
  const kept = await keepSessionPicksOnBot(
    bots,
    applyPicks('claude', BOT_CHAT),
    sessionLookup('folder:w1', BOT_CHAT)
  )
  expect(kept).toBe(true)
  expect(update).not.toHaveBeenCalled()
})
