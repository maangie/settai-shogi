import {useEffect, useMemo, useReducer, useState} from 'react'
import type {Dispatch} from 'react'
import {createRoot} from 'react-dom/client'
import {Color} from '../vendor/tsshogi/src/color'
import {initial, reduce} from './match'
import {Board, Hand} from './Board'
import {MatchPanel} from './MatchPanel'
import {legalMoves} from './rules'

/**
 * 後手番に応手を予約し、手番の変更や再開時に取り消す。
 * @param thinking 後手の応手を待っているか。
 * @param round 現在の対局番号。
 * @param ply 現在の局面履歴の長さ。
 * @param dispatch 対局状態に操作を伝える関数。
 * @returns 戻り値なし。
 */
const useReplyTimer = (
  thinking: boolean, round: number, ply: number, dispatch: Dispatch<Parameters<typeof reduce>[1]>,
) => {
  useEffect(
    /**
     * 後手の応手を予約する。
     * @returns 予約を解除する関数。予約しない場合は未定義。
     */
    () => {
      if (!thinking) return
      const timer = window.setTimeout(
        /**
         * 予約された後手の応手を実行する。
         * @returns 戻り値なし。
         */
        () => dispatch({type: 'reply', round, ply}),
        500,
      )

      /**
       * 予約した応手を取り消す。
       * @returns 戻り値なし。
       */
      const clearReplyTimer = () => window.clearTimeout(timer)
      return clearReplyTimer
    },
    [thinking, round, ply, dispatch],
  )
}

/**
 * 将棋盤、持ち駒、着手操作を表示する。
 * @returns 対局画面。
 */
const App = () => {
  const [state, dispatch] = useReducer(reduce, initial)
  const [source, setSource] = useState('')
  const [promotion, setPromotion] = useState<string[]>([])
  const {position, round, ended} = state
  const ply = state.history.length
  const thinking = !ended && position.color === Color.WHITE
  const moves = useMemo(
    /**
     * 着手できる手を計算する。
     * @returns 現在の手番で選べる指し手。
     */
    () => ended || thinking ? [] : legalMoves(position), [ended, thinking, position]
  )

  useReplyTimer(thinking, round, ply, dispatch)

  const sources = new Set(moves.map(
    /**
     * 指し手から移動元を取り出す。
     * @param move 合法な指し手。
     * @returns 移動元の USI 文字列。
     */
    (move) => move.usi.slice(0, 2)
  ))
  const destinations = new Map<string, string[]>()
  for (const move of moves) {
    if (!move.usi.startsWith(source) || !source) continue
    const square = move.to.usi
    const options = destinations.get(square) ?? []
    options.push(move.usi)
    destinations.set(square, options)
  }

  /**
   * 選択した指し手を確定する。
   * @param move 着手する USI 指し手。
   * @returns 戻り値なし。
   */
  const playMove = (move: string) => {
    setSource('')
    setPromotion([])
    dispatch({type: 'move', move})
  }

  /**
   * マスまたは持ち駒を選択する。
   * @param square 選択したマス。
   * @returns 戻り値なし。
   */
  const pickSquare = (square: string) => {
    const options = destinations.get(square)
    if (!options) return setSource(source === square ? '' : square)
    if (options.length === 1) return playMove(options[0])
    setPromotion(options)
  }

  /**
   * 選択を解除して対局を終了または再開する。
   * @param type 対局を終了または再開する操作。
   * @returns 戻り値なし。
   */
  const resetSelection = (type: 'restart' | 'resign') => {
    setSource('')
    setPromotion([])
    dispatch({type})
  }

  /**
   * 成りの選択を閉じ、移動先を選び直せるようにする。
   * @returns 戻り値なし。
   */
  const cancelPromotion = () => setPromotion([])

  const selection = {position, source, sources, locked: promotion.length > 0}
  const marked = state.lastMove.slice(2, 4)
  return (
    <main>
      <header><h1>接待将棋</h1></header>
      <div className="layout">
        <div>
          <Hand {...selection} color={Color.WHITE} onPick={pickSquare} />
          <Board {...selection} marked={marked} destinations={destinations} onPick={pickSquare} />
          <Hand {...selection} color={Color.BLACK} onPick={pickSquare} />
        </div>
        <MatchPanel ended={ended} thinking={thinking} checked={position.checked} comment={state.comment}
          captureReaction={state.captureReaction} promotion={promotion} playMove={playMove}
          cancelPromotion={cancelPromotion} finish={resetSelection} />
      </div>
    </main>
  )
}

const root = document.querySelector('#app')
if (!root) throw new Error('画面の表示先がありません')
createRoot(root).render(<App />)
