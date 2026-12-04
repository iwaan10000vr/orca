import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BotChatRow } from '../../../../shared/bots/bot-chat-row'
import { makeTestBot } from '../../../../shared/bots/bot.test-fixture'
import { testOrcaSessionId } from '../../../../shared/agent-session/identity/orca-session-address-test-fixture'
import { LOOK_AROUND_REFUSAL } from '../../../bots/bot-look-around-policy'
import { closeBotSession } from '../../../bots/bot-chat-session'
import { readAgentSessionRecordStore } from '../../orchestration/addressing/session-lineage/structured-session-lineage'
import { botChatTakingMail, readBotChats } from './bots-chats'
import { BOT_CHAT_LIFECYCLE_METHODS } from './bots-chats-lifecycle'

vi.mock('./bots-chats', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  botChatTakingMail: vi.fn(),
  readBotChats: vi.fn()
}))

vi.mock('../../../bots/bot-chat-session', () => ({ closeBotSession: vi.fn() }))

vi.mock(
  '../../orchestration/addressing/session-lineage/structured-session-lineage',
  async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    readAgentSessionRecordStore: vi.fn(() => null)
  })
)

const BOT = makeTestBot({ id: 'ranger-id', name: 'ranger' })
const CHAT = testOrcaSessionId('7d2e4a1b-9c3f-4e8a-8b12-3f4a5b6c7d8e')
const LOOK_AROUND = testOrcaSessionId('9a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d')

// oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the close handler reads only runtime.bots and runtime.lookAround; the rest is unused in these cases.
const context = {
  runtime: {
    bots: { assertEnabled: () => undefined, list: () => [BOT] },
    lookAround: {
      botOfLook: (id: string) => (id === LOOK_AROUND ? { botId: BOT.id } : null)
    }
  }
} as unknown as Parameters<(typeof BOT_CHAT_LIFECYCLE_METHODS)[number]['handler']>[1]

const close = BOT_CHAT_LIFECYCLE_METHODS[0]!

function row(overrides: Partial<BotChatRow> = {}): BotChatRow {
  return {
    id: CHAT,
    title: null,
    lastActivityAt: 0,
    lastAsked: null,
    lastSaid: null,
    home: false,
    self: false,
    closed: false,
    ...overrides
  }
}

function closeChat(params: { bot?: string; callerSessionId?: string; chatId: string }) {
  return close.handler(params, context)
}

function foundChat(title = 'Some chat', sessionId = CHAT) {
  return vi.mocked(botChatTakingMail).mockResolvedValue({ title, sessionId })
}

beforeEach(() => {
  vi.mocked(botChatTakingMail).mockReset()
  vi.mocked(readBotChats).mockReset()
  vi.mocked(closeBotSession).mockReset()
  vi.mocked(readAgentSessionRecordStore).mockReturnValue(null)
})

describe('bots.chats.close', () => {
  it('registers close only', () => {
    expect(BOT_CHAT_LIFECYCLE_METHODS.map((method) => method.name)).toEqual(['bots.chats.close'])
  })

  it('refuses to run from a look-around session without resolving a chat', async () => {
    await expect(
      closeChat({ bot: 'ranger', callerSessionId: LOOK_AROUND, chatId: `chat:${CHAT}` })
    ).rejects.toThrow(LOOK_AROUND_REFUSAL)
    expect(botChatTakingMail).not.toHaveBeenCalled()
  })

  it('refuses a chat that is gone or already closed', async () => {
    vi.mocked(botChatTakingMail).mockResolvedValue(null)
    await expect(closeChat({ bot: 'ranger', chatId: `chat:${CHAT}` })).rejects.toThrow(
      'has no open chat'
    )
  })

  it("refuses the bot's current Home Chat without stopping it", async () => {
    foundChat('Home', CHAT)
    vi.mocked(readBotChats).mockResolvedValue([row({ home: true })])
    await expect(closeChat({ bot: 'ranger', chatId: `chat:${CHAT}` })).rejects.toThrow(
      'Home Chat cannot be closed'
    )
    expect(closeBotSession).not.toHaveBeenCalled()
  })

  it('refuses to close the asking chat itself', async () => {
    foundChat()
    vi.mocked(readBotChats).mockResolvedValue([row()])
    await expect(
      closeChat({ bot: 'ranger', callerSessionId: CHAT, chatId: `chat:${CHAT}` })
    ).rejects.toThrow('A chat cannot close itself')
    expect(closeBotSession).not.toHaveBeenCalled()
  })

  it('closes the chat and strips the chat: prefix', async () => {
    foundChat()
    vi.mocked(readBotChats).mockResolvedValue([row()])
    vi.mocked(closeBotSession).mockResolvedValue({ stopped: true, closeAttempted: true })

    await expect(closeChat({ bot: 'ranger', chatId: `chat:${CHAT}` })).resolves.toEqual({
      bot: 'ranger',
      chatId: CHAT,
      sessionId: CHAT,
      title: 'Some chat',
      closed: true
    })
    expect(closeBotSession).toHaveBeenCalledWith(context.runtime, CHAT)
  })

  it('reports a start still running as closing', async () => {
    foundChat()
    vi.mocked(readBotChats).mockResolvedValue([row()])
    vi.mocked(closeBotSession).mockResolvedValue({
      stopped: false,
      closeAttempted: true,
      whenStartEnds: Promise.resolve(true)
    })

    await expect(closeChat({ bot: 'ranger', chatId: `chat:${CHAT}` })).resolves.toMatchObject({
      chatId: CHAT,
      closed: true,
      closing: true
    })
  })

  it('refuses with the reason when the chat does not stop', async () => {
    foundChat()
    vi.mocked(readBotChats).mockResolvedValue([row()])
    vi.mocked(closeBotSession).mockResolvedValue({
      stopped: false,
      closeAttempted: true,
      reason: 'still attached'
    })

    await expect(closeChat({ bot: 'ranger', chatId: `chat:${CHAT}` })).rejects.toThrow(
      'still attached'
    )
  })
})
