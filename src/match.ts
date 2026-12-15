import {Color} from '../vendor/tsshogi/src/color'
import {standardPieceName} from '../vendor/tsshogi/src/piece'
import {Position} from '../vendor/tsshogi/src/position'
import {advance, legalMoves} from './rules'
import {captureAt, selectReply} from './opponent'
import {scenarios} from './opening'
import {chooseReply} from './reply'

/** 初期局面または着手後の局面に関する履歴。 */
type History = {
  sfen: string // 盤面、持ち駒、手番を表す SFEN。
  checked: boolean // 次の手番の玉に王手がかかっているか。
}

/** 対局の現在の状態。 */
type Match = {
  position: Position // 現在の局面。
  history: History[] // 初期局面からの局面履歴。
  lastMove: string // 直前の指し手を表す USI 文字列。
  comment: string // 対局中に表示する台詞。
  captureReaction: string // 駒取りに対する台詞。
  ended: boolean // 対局が終了したか。
  round: number // 再開前の応手を無効にするための対局番号。
  capturedValue: number // 直前の着手で取った駒の価値。
}

/** 対局状態を更新する操作。 */
type Action =
  | {
    type: 'move' // プレイヤーの着手を実行する操作。
    move: string // USI 形式の指し手。
  }
  | {
    type: 'reply' // 後手の応手を実行する操作。
    round: number // 応手を予約したときの対局番号。
    ply: number // 応手を予約したときの局面履歴の長さ。
  }
  | {
    type: 'restart' // 対局を初期局面から始め直す操作。
  }
  | {
    type: 'resign' // 対局を投了で終える操作。
  }

const startingPosition = new Position()
const afterFirstMove = advance(startingPosition, '7g7f')
const scenarioStart = afterFirstMove && advance(afterFirstMove, '3c3d')
export const initial: Match = {
  position: startingPosition,
  history: [{sfen: startingPosition.sfen, checked: false}],
  lastMove: '',
  comment: 'よし、始めよっか！よろしくね 👋😊',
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
  const occurrences = history.flatMap(
    /**
     * 同じ局面が出現した位置を抽出する。
     * @param entry 局面履歴の項目。
     * @param index 履歴上の位置。
     * @returns 同じ局面なら位置を含む配列。
     */
    ({sfen}, index) => sfen === target ? [index] : []
  )
  if (occurrences.length < 4) return ''
  const start = occurrences[occurrences.length - 4]
  const cycle = history.slice(start + 1)
  for (const parity of [0, 1]) {
    const checks = cycle.filter(
      /**
       * 片方の手番の局面を抽出する。
       * @param _ 未使用の履歴項目。
       * @param index 繰り返し区間での位置。
       * @returns 指定した側の着手か。
       */
      (_, index) => index % 2 === parity
    )
    if (checks.length && checks.every(
      /**
       * 着手後に王手がかかっているか確認する。
       * @param entry 着手後の局面履歴。
       * @returns 王手がかかっているか。
       */
      ({checked}) => checked
    )) {
      if ((start + parity) % 2 === 0) return '先手の連続王手で、今回はこっちの勝ちだね 🔁'
      return '後手の連続王手だ。そっちの勝ちだね 🔁'
    }
  }
  return '同じ局面が４回！千日手で引き分けだね 🔁🤝'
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
    const reaction = playerMoved ? `あっ、${name}を取られた！ 😮` : `おっ、${name}いただきっ！ 🙌`
    captureReaction = [captureReaction, reaction].filter(Boolean).join(' ')
  }
  const history = [...state.history, {sfen: position.sfen, checked: position.checked}]
  let result = ''
  if (!legalMoves(position).length) {
    if (position.color === Color.BLACK) {
      result = 'こっちの勝ちだね！対局ありがと〜 👋'
    } else {
      result = '参った〜！そっちの勝ち！おめでとう 🎉👏'
    }
  } else {
    result = repetition(history)
  }
  return {
    ...state, position, history, lastMove: move, comment: result || comment, captureReaction,
    ended: Boolean(result), capturedValue: captureAt(state.position, move),
  }
}

/**
 * 序盤の所定の局面に合う応手と台詞を取得する。
 * @param state プレイヤーが指した直後の対局状態。
 * @returns シナリオの応手。該当しない場合は null。
 */
const openingReply = (state: Match) => {
  const previous = state.history.at(-2)?.sfen
  const matchesOpening = state.history.length === 4 && previous === scenarioStart?.sfen
  const edgePawnFirst = state.history.length === 2 && (state.lastMove === '1g1f' || state.lastMove === '9g9f')
  if (!matchesOpening && !edgePawnFirst) return null
  if (!Object.hasOwn(scenarios, state.lastMove)) return null
  const scenario = scenarios[state.lastMove as keyof typeof scenarios]
  const candidates = scenario.candidates.filter(
    /**
     * 現在の盤面で応手を指せるか確認する。
     * @param candidate シナリオで用意された候補。
     * @returns 応手が合法かどうか。
     */
    (candidate) => advance(state.position, candidate.move) !== null
  )
  if (!candidates.length) return null
  return chooseReply({capturedValue: state.capturedValue, candidates})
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
  if (action.type === 'resign') {
    return {...state, ended: true, comment: '対局ありがと！また指そうね 👋😊'}
  }
  if (action.type === 'move') {
    if (state.position.color !== Color.BLACK) return state
    return commitMove(state, action.move, 'ちょっと考え中… 🤔')
  }
  if (state.position.color !== Color.WHITE || action.round !== state.round || action.ply !== state.history.length) {
    return state
  }
  const reply = openingReply(state) ?? selectReply(state.position, state.capturedValue, state.history.length)
  return reply ? commitMove(state, reply.move, reply.comment) : state
}
