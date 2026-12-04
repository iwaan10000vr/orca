// `bots.chats.close`: stop one of a bot's chats, never its Home Chat.
import type { Bot } from '../../../../shared/bot-types'
import { isOrcaSessionId } from '../../../../shared/agent-session/identity/orca-session-address'
import { BotChatClose } from '../../../../shared/rpc-contract/bots-params'
import { closeBotSession } from '../../../bots/bot-chat-session'
import { createCanonicalOrcaSessionResolver } from '../../orchestration/addressing/session-lineage/canonical-orca-session-id'
import { readAgentSessionRecordStore } from '../../orchestration/addressing/session-lineage/structured-session-lineage'
import { defineMethod, InvalidArgumentError } from '../core'
import { botChatId, botChatTakingMail, chatsTarget, readBotChats } from './bots-chats'

/** Whether `sessionId` is the asking chat itself, through a /clear as well. */
function isAskingChat(sessionId: string | undefined, chatId: string): boolean {
  if (!sessionId || !isOrcaSessionId(sessionId)) {
    return false
  }
  return createCanonicalOrcaSessionResolver(readAgentSessionRecordStore())(sessionId) === chatId
}

function noOpenChat(bot: Bot, chatId: string): InvalidArgumentError {
  return new InvalidArgumentError(
    `${bot.name} has no open chat ${chatId}. \`orca bot chats --bot ${bot.name}\` lists them.`
  )
}

function homeChatRefusal(bot: Bot): InvalidArgumentError {
  return new InvalidArgumentError(
    `${bot.name}'s Home Chat cannot be closed. \`orca bot new-chat\` starts a new one; this one stays in history.`
  )
}

function selfRefusal(): InvalidArgumentError {
  return new InvalidArgumentError(
    'A chat cannot close itself. Run this from another chat or from a terminal.'
  )
}

/** Stops one of a bot's chats; its history stays, and a start still running closes once it ends. */
const BOT_CHATS_CLOSE_METHOD = defineMethod({
  name: 'bots.chats.close',
  permission: 'workspace',
  params: BotChatClose,
  handler: async (params, context) => {
    const { runtime } = context
    const { bot, asking } = chatsTarget(runtime, params, context)
    const chatId = botChatId(params.chatId)
    const chat = await botChatTakingMail(runtime, bot, chatId)
    if (!chat) {
      throw noOpenChat(bot, chatId)
    }
    const rows = await readBotChats(runtime, bot, asking ?? null, true)
    if (rows.some((row) => row.id === chatId && row.home && !row.closed)) {
      throw homeChatRefusal(bot)
    }
    if (isAskingChat(asking, chatId)) {
      throw selfRefusal()
    }
    const closed = await closeBotSession(runtime, chat.sessionId)
    if (!closed.stopped) {
      if (!closed.whenStartEnds) {
        throw new InvalidArgumentError(
          `Could not close ${bot.name}'s chat ${chatId}: ${closed.reason ?? 'the chat did not stop'}`
        )
      }
      return {
        bot: bot.name,
        chatId,
        sessionId: chat.sessionId,
        title: chat.title,
        closed: true as const,
        closing: true as const
      }
    }
    return {
      bot: bot.name,
      chatId,
      sessionId: chat.sessionId,
      title: chat.title,
      closed: true as const
    }
  }
})

export const BOT_CHAT_LIFECYCLE_METHODS = [BOT_CHATS_CLOSE_METHOD]
