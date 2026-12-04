import { expect, it } from 'vitest'
import type { BotLaunch } from './bot-launch'
import { botLaunchWithPicks } from './bot-launch'

it('starts another model options afresh when the pick changes the model', () => {
  const launch: BotLaunch = {
    model: 'gpt-6.2-terra',
    options: { effort: 'medium', fastMode: 'true' }
  }

  expect(
    botLaunchWithPicks(launch, [
      { modelId: 'gpt-6.2-sol', optionId: 'model', value: 'gpt-6.2-sol' }
    ])
  ).toEqual({ model: 'gpt-6.2-sol' })
})

it('keeps and updates the options of the same model', () => {
  const launch: BotLaunch = { model: 'gpt-6.2-terra', options: { effort: 'medium' } }

  expect(
    botLaunchWithPicks(launch, [{ modelId: 'gpt-6.2-terra', optionId: 'effort', value: 'high' }])
  ).toEqual({ model: 'gpt-6.2-terra', options: { effort: 'high' } })
})

it('drops an option picked for a model the bot does not run when the guess must not be adopted', () => {
  const launch: BotLaunch = { model: 'gpt-6.2-terra' }

  expect(
    botLaunchWithPicks(launch, [
      {
        modelId: 'gpt-6.2-sol',
        optionId: 'effort',
        value: 'high',
        adoptModelAsLaunchDefault: false
      }
    ])
  ).toEqual({ model: 'gpt-6.2-terra' })
})

it('adopts the picked model when the pick does not withhold the guess', () => {
  const launch: BotLaunch = { model: 'gpt-6.2-terra' }

  expect(
    botLaunchWithPicks(launch, [{ modelId: 'gpt-6.2-sol', optionId: 'effort', value: 'high' }])
  ).toEqual({ model: 'gpt-6.2-sol', options: { effort: 'high' } })
})

it('keeps the saved launch when the picked values cannot be saved', () => {
  const launch: BotLaunch = { model: 'gpt-6.2-terra' }

  expect(
    botLaunchWithPicks(launch, [
      { modelId: 'gpt-6.2-terra', optionId: 'model', value: 'bad\0model' }
    ])
  ).toBe(launch)
})
