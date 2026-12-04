import { expect, it } from 'vitest'
import type { Bot } from '../../shared/bot-types'
import { botStartOptions } from './bot-start-options'

const CODEBOT = (launch: Bot['launch']) => ({ agent: 'codex' as const, launch })

const TERRA_SAVED = { codex: { model: 'gpt-6.2-terra' } }

it('keeps the bot launch model over the new-chat default for background work', () => {
  expect(
    botStartOptions(
      () => ({ nativeChatSessionOptions: TERRA_SAVED }),
      CODEBOT({ model: 'gpt-6.2-sol', options: { effort: 'high' } }),
      true
    )
  ).toEqual({ model: 'gpt-6.2-sol', effort: 'high' })
})

it('uses the Settings > Agents model for background work when the bot has no launch', () => {
  expect(
    botStartOptions(
      () => ({ agentLaunchChoices: { codex: { model: 'gpt-6.2-sol' } } }),
      CODEBOT(undefined),
      true
    )
  ).toEqual({ model: 'gpt-6.2-sol' })
})

it('inherits the remembered new-chat model when Settings > Agents only sets options', () => {
  // The agent had no model of its own, so the owner's new-chat default must survive instead of
  // starting on the agent's own default model.
  expect(
    botStartOptions(
      () => ({
        nativeChatSessionOptions: {
          codex: {
            model: 'gpt-6.2-terra',
            valuesByModel: { 'gpt-6.2-terra': { effort: 'low' } }
          }
        },
        agentLaunchChoices: { codex: { options: { effort: 'medium' } } }
      }),
      CODEBOT(undefined),
      true
    )
  ).toEqual({ model: 'gpt-6.2-terra', effort: 'medium' })
})

it('starts background work without a model key when nothing anywhere names one', () => {
  const seed = botStartOptions(
    () => ({ agentLaunchChoices: { codex: { options: { effort: 'high' } } } }),
    CODEBOT(undefined),
    true
  )
  expect(seed).toEqual({ effort: 'high' })
  expect(seed).not.toHaveProperty('model')
})

it('leaves the owner chats on their own defaults when background is false', () => {
  expect(
    botStartOptions(() => ({ nativeChatSessionOptions: TERRA_SAVED }), CODEBOT(undefined), false)
  ).toEqual({})
})

it('keeps options-only bot launch options alongside the inherited new-chat model', () => {
  expect(
    botStartOptions(
      () => ({ nativeChatSessionOptions: TERRA_SAVED }),
      CODEBOT({ options: { effort: 'high' } }),
      true
    )
  ).toEqual({ model: 'gpt-6.2-terra', effort: 'high' })
})
