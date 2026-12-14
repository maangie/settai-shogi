import {Color} from '../vendor/tsshogi/src/color'
import {standardPieceName} from '../vendor/tsshogi/src/piece'
import {Position} from '../vendor/tsshogi/src/position'
import {advance, legalMoves} from './rules'
import {captureAt, selectReply} from './opponent'

type History = {sfen: string; checked: boolean}
type Match = {
  position: Position
  history: History[]
  lastMove: string
  comment: string
  captureReaction: string
  ended: boolean
  round: number
  capturedValue: number
}

type Action =
  | {type: 'move'; move: string}
  | {type: 'reply'; round: number; ply: number}
  | {type: 'restart'}
  | {type: 'resign'}

const startingPosition = new Position()
export const initial: Match = {
  position: startingPosition,
  history: [{sfen: startingPosition.sfen, checked: false}],
  lastMove: '',
  comment: 'よろしくお願いします。',
  captureReaction: '',
  ended: false,
  round: 0,
  capturedValue: 0,
}

/**
 * 同一局面の4回出現と連続王手を判定する。
 * @param history 着手後の局面の履歴。
 * @returns 終局時のメッセージ。継続時は空文字。
 */
const repetition = (history: History[]) => {
  const target = history.at(-1)?.sfen
  const occurrences = history.flatMap(({sfen}, index) => sfen === target ? [index] : [])
  if (occurrences.length < 4) return ''
  const start = occurrences[occurrences.length - 4]
  const cycle = history.slice(start + 1)
  for (const parity of [0, 1]) {
    const checks = cycle.filter((_, index) => index % 2 === parity)
    if (checks.length && checks.every(({checked}) => checked)) {
      return (start + parity) % 2 === 0 ? '先手の連続王手で後手の勝ちです。' : '後手の連続王手で先手の勝ちです。'
    }
  }
  return '千日手で引き分けです。'
}

/**
 * 合法な着手を反映し、終局条件を確認する。
 * @param state 着手前の対局状態。
 * @param move USI 形式の指し手。
 * @param comment 着手後に表示するコメント。
 * @returns 着手後の対局状態。
 */
const commitMove = (state: Match, move: string, comment: string): Match => {
  const position = advance(state.position, move)
  if (!position) return state
  const captured = state.position.createMoveByUSI(move)?.capturedPieceType
  const playerMoved = state.position.color === Color.BLACK
  let captureReaction = playerMoved ? '' : state.captureReaction
  if (captured) {
    const name = standardPieceName(captured)
    const reaction = playerMoved ? `おっと、${name}を取られましたね。` : `失礼、${name}を一枚いただきます。`
    captureReaction = [captureReaction, reaction].filter(Boolean).join(' ')
  }
  const history = [...state.history, {sfen: position.sfen, checked: position.checked}]
  let result = ''
  if (!legalMoves(position).length) {
    result = position.color === Color.BLACK ? '後手の勝ちです。対局ありがとうございました。' : '参りました。先手の勝ちです。'
  } else {
    result = repetition(history)
  }
  return {
    ...state, position, history, lastMove: move, comment: result || comment, captureReaction,
    ended: Boolean(result), capturedValue: captureAt(state.position, move),
  }
}

/**
 * 対局への操作を反映する。
 * @param state 現在の対局状態。
 * @param action 着手、応手、投了または再開。
 * @returns 操作後の対局状態。
 */
export const reduce = (state: Match, action: Action): Match => {
  if (action.type === 'restart') return {...initial, round: state.round + 1}
  if (state.ended) return state
  if (action.type === 'resign') return {...state, ended: true, comment: '対局ありがとうございました。また指しましょう。'}
  if (action.type === 'move') {
    if (state.position.color !== Color.BLACK) return state
    return commitMove(state, action.move, '考えています…')
  }
  if (state.position.color !== Color.WHITE || action.round !== state.round || action.ply !== state.history.length) {
    return state
  }
  const reply = selectReply(state.position, state.capturedValue, state.history.length)
  return reply ? commitMove(state, reply.move, reply.comment) : state
}
