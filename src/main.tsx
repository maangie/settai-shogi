import {useEffect, useMemo, useReducer, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Color} from '../vendor/tsshogi/src/color'
import {initial, reduce} from './match'
import {boardCells, handPieces, legalMoves} from './rules'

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
  const moves = useMemo(() => ended || thinking ? [] : legalMoves(position), [ended, thinking, position])

  useEffect(() => {
    if (!thinking) return
    const timer = window.setTimeout(() => dispatch({type: 'reply', round, ply}), 500)
    return () => window.clearTimeout(timer)
  }, [thinking, round, ply])

  const sources = new Set(moves.map((move) => move.usi.slice(0, 2)))
  const destinations = new Map<string, string[]>()
  for (const move of moves) {
    if (!move.usi.startsWith(source) || !source) continue
    const square = move.to.usi
    const options = destinations.get(square) ?? []
    options.push(move.usi)
    destinations.set(square, options)
  }

  /** @param move 着手する USI 指し手。 @returns 戻り値なし。 */
  const playMove = (move: string) => {
    setSource('')
    setPromotion([])
    dispatch({type: 'move', move})
  }

  /** @param square 選択したマス。 @returns 戻り値なし。 */
  const pickSquare = (square: string) => {
    const options = destinations.get(square)
    if (!options) return setSource(source === square ? '' : square)
    if (options.length === 1) return playMove(options[0])
    setPromotion(options)
  }

  /** @param type 対局を終了または再開する操作。 @returns 戻り値なし。 */
  const resetSelection = (type: 'restart' | 'resign') => {
    setSource('')
    setPromotion([])
    dispatch({type})
  }

  /** @param color 持ち駒の所有者。 @returns 持ち駒の表示。 */
  const renderHand = (color: Color) => {
    const hand = handPieces(position, color)
    return (
      <div className="hand" aria-label={color === Color.BLACK ? '先手の持ち駒' : '後手の持ち駒'}>
        <span>{color === Color.BLACK ? '先手' : '後手'}の持ち駒</span>
        {hand.length === 0 && <span>なし</span>}
        {hand.map(({source: key, name, count}) => color === Color.WHITE ?
          <span key={key}>{name}×{count}</span> :
          <button key={key} type="button" disabled={!sources.has(key) || promotion.length > 0}
            aria-pressed={source === key} onClick={() => setSource(source === key ? '' : key)}>
            {name}×{count}
          </button>)}
      </div>
    )
  }

  const marked = state.lastMove.slice(2, 4)
  return (
    <main>
      <header><h1>接待将棋</h1></header>
      <div className="layout">
        <div>
          {renderHand(Color.WHITE)}
          <div id="board" role="group" aria-label="将棋盤">
            {boardCells(position).map(({square, piece, opponent}) => {
              const key = square.usi
              const destination = destinations.has(key)
              const className = ['cell', key === marked && 'last', source === key && 'selected',
                destination && 'destination'].filter(Boolean).join(' ')
              const label = `${square.file}筋${square.rank}段 ${piece ?? '空き'}`
              return (
                <button key={key} type="button" className={className}
                  disabled={promotion.length > 0 || (!sources.has(key) && !destination)}
                  aria-label={destination ? `${label}へ指す` : label}
                  aria-pressed={sources.has(key) ? source === key : undefined} onClick={() => pickSquare(key)}>
                  {piece && <span className={opponent ? 'piece opponent' : 'piece'}>{piece}</span>}
                </button>
              )
            })}
          </div>
          {renderHand(Color.BLACK)}
        </div>
        <section aria-label="対局">
          {!ended && <p>{thinking ? '後手番' : '先手番'}{position.checked ? '・王手' : ''}</p>}
          <p id="comment" role="status">{state.comment}</p>
          <div role="status">
            {state.captureReaction && <p>{state.captureReaction}</p>}
          </div>
          {promotion.length > 0 && (
            <div className="actions" role="group" aria-label="成りの選択">
              {promotion.map((move) => (
                <button key={move} type="button" onClick={() => playMove(move)}>
                  {move.endsWith('+') ? '成る' : '成らない'}
                </button>
              ))}
              <button type="button" onClick={() => setPromotion([])}>選び直す</button>
            </div>
          )}
          <div className="actions">
            {!ended && <button type="button" onClick={() => resetSelection('resign')}>投了</button>}
            <button id="restart" type="button" onClick={() => resetSelection('restart')}>最初から</button>
          </div>
        </section>
      </div>
    </main>
  )
}

const root = document.querySelector('#app')
if (!root) throw new Error('画面の表示先がありません')
createRoot(root).render(<App />)
