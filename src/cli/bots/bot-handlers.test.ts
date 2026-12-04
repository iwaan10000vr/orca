import { afterEach, describe, expect, it, vi } from 'vitest'
import { makeTestBot } from '../../shared/bots/bot.test-fixture'
import type { Bot } from '../../shared/bot-types'
import type { HandlerContext } from '../dispatch/dispatch'
import { RuntimeClientError } from '../runtime/connection/types'
import { BOT_HANDLERS } from './bot'

const RANGER = makeTestBot({
  id: 'ranger-id',
  name: 'ranger',
  launch: { model: 'gpt-6.2-terra', options: { effort: 'medium' } }
})

type Reply = { ok: true; result: unknown }

function reply(result: unknown): Reply {
  return { ok: true, result }
}

function makeContext(
  flags: [string, string | boolean][],
  respond: (method: string, params?: unknown) => unknown
): HandlerContext {
  const call = vi.fn(async (method: string, params?: unknown) => respond(method, params))
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the CLI handler reads only flags, json and client.call.
  return {
    flags: new Map(flags),
    client: { call },
    cwd: process.cwd(),
    json: true
  } as unknown as HandlerContext
}

function botReply(bot: Bot = RANGER) {
  return (method: string): Reply => {
    if (method === 'bots.list') {
      return reply({ bots: [bot], threadReplies: true })
    }
    return reply({ bot })
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('orca bot model', () => {
  it('reads the current launch with bots.list alone', async () => {
    const logged = vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext([['bot', 'ranger']], botReply())

    await BOT_HANDLERS['bot model']!(context)

    expect(context.client.call).toHaveBeenCalledTimes(1)
    expect(context.client.call).toHaveBeenCalledWith('bots.list')
    expect(JSON.parse(String(logged.mock.calls[0]![0]))).toEqual({
      bot: 'ranger',
      agent: 'codex',
      launch: { model: 'gpt-6.2-terra', options: { effort: 'medium' } },
      inherits: false
    })
  })

  it('inherits the new-chat default with a null launch', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext(
      [
        ['bot', 'ranger'],
        ['inherit', true]
      ],
      botReply()
    )

    await BOT_HANDLERS['bot model']!(context)

    expect(context.client.call).toHaveBeenCalledWith('bots.update', {
      botId: 'ranger-id',
      updates: { launch: null }
    })
  })

  it('sets a new model and effort together', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext(
      [
        ['bot', 'ranger'],
        ['model', 'new-model'],
        ['effort', 'high']
      ],
      botReply()
    )

    await BOT_HANDLERS['bot model']!(context)

    expect(context.client.call).toHaveBeenCalledWith('bots.update', {
      botId: 'ranger-id',
      updates: { launch: { model: 'new-model', options: { effort: 'high' } } }
    })
  })

  it('drops the old model options when the model changes', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext(
      [
        ['bot', 'ranger'],
        ['model', 'brand-new']
      ],
      botReply()
    )

    await BOT_HANDLERS['bot model']!(context)

    expect(context.client.call).toHaveBeenCalledWith('bots.update', {
      botId: 'ranger-id',
      updates: { launch: { model: 'brand-new' } }
    })
  })

  it('rejects --inherit with --model', async () => {
    const context = makeContext(
      [
        ['bot', 'ranger'],
        ['inherit', true],
        ['model', 'new-model']
      ],
      botReply()
    )

    await expect(BOT_HANDLERS['bot model']!(context)).rejects.toMatchObject({
      code: 'invalid_argument'
    })
    expect(context.client.call).not.toHaveBeenCalled()
  })
})

describe('orca bot chats close and delete', () => {
  it('closes the chat by its printed id', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext(
      [
        ['chat', 'chat:xxx'],
        ['bot', 'ranger']
      ],
      (method) =>
        method === 'bots.list'
          ? reply({ bots: [RANGER], threadReplies: true })
          : reply({ bot: 'ranger', chatId: 'chat:xxx', title: 'x', closed: true })
    )

    await BOT_HANDLERS['bot chats close']!(context)

    expect(context.client.call).toHaveBeenCalledWith('bots.chats.close', {
      bot: 'ranger',
      chatId: 'chat:xxx'
    })
  })

  it('deletes the chat by its printed id', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext(
      [
        ['chat', 'chat:xxx'],
        ['bot', 'ranger']
      ],
      (method) =>
        method === 'bots.list'
          ? reply({ bots: [RANGER], threadReplies: true })
          : reply({ bot: 'ranger', chatId: 'chat:xxx', deleted: true })
    )

    await BOT_HANDLERS['bot chats delete']!(context)

    expect(context.client.call).toHaveBeenCalledWith('bots.chats.delete', {
      bot: 'ranger',
      chatId: 'chat:xxx'
    })
  })

  it.each(['bot chats close', 'bot chats delete'])('%s needs a chat id', async (key) => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext([['bot', 'ranger']], botReply())

    await expect(BOT_HANDLERS[key]!(context)).rejects.toBeInstanceOf(RuntimeClientError)
    await expect(BOT_HANDLERS[key]!(context)).rejects.toMatchObject({
      code: 'invalid_argument'
    })
  })

  it('still lists a bot chats', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined)
    const context = makeContext([['bot', 'ranger']], (method) =>
      method === 'bots.list'
        ? reply({ bots: [RANGER], threadReplies: true })
        : reply({ bot: 'ranger', chats: [] })
    )

    await BOT_HANDLERS['bot chats']!(context)

    expect(context.client.call).toHaveBeenCalledWith('bots.chats', { botId: 'ranger-id' })
  })
})
