import {useEffect, useReducer} from 'react'
import {createRoot} from 'react-dom/client'
import {scenarios} from './opening.mjs'
import {chooseReply} from './reply.mjs'
import {advance, boardCells, demoPosition} from './rules'

type OpeningMove = keyof typeof scenarios
type State = {
  position: typeof demoPosition
  lastMove: string
  comment: string
  pending: OpeningMove | null
  played: boolean
  round: number
  selectedSquare: string | null
}
type Action =
  | {type: 'square'; square: string}
  | {type: 'reply'; round: number}
  | {type: 'restart'}

const initial: State = {
  position: demoPosition,
  lastMove: '3c3d',
  comment: 'よろしくお願いします。次の一手をどうぞ。',
  pending: null,
  played: false,
  round: 0,
  selectedSquare: null,
}

const openingMoves = Object.keys(scenarios) as OpeningMove[]

/**
 * 着手、応手、再開を盤面に反映する。
 * @param state 現在の対局状態。
 * @param action 対局で起きた操作。
 * @returns 操作後の対局状態。
 */
const reduce = (state: State, action: Action): State => {
  if (action.type === 'restart') return {...initial, round: state.round + 1}
  if (action.type === 'square') {
    if (state.played) return state
    if (action.square === state.selectedSquare) return {...state, selectedSquare: null}
    const moves = openingMoves.filter((move) => advance(state.position, move))
    const move = moves.find((candidate) =>
      candidate.slice(0, 2) === state.selectedSquare && candidate.slice(2, 4) === action.square,
    )
    if (!move) {
      const canSelect = moves.some((candidate) => candidate.startsWith(action.square))
      return {...state, selectedSquare: canSelect ? action.square : null}
    }
    const position = advance(state.position, move)
    if (!position) return {...state, comment: 'その手は指せません。'}
    return {
      ...state,
      position,
      lastMove: move,
      comment: '考えています…',
      pending: move,
      played: true,
      selectedSquare: null,
    }
  }
  if (!state.pending || state.round !== action.round) return state
  const reply = chooseReply(scenarios[state.pending])
  const position = advance(state.position, reply.move)
  if (!position) return {...state, pending: null, comment: '応手を確定できませんでした。'}
  return {
    ...state,
    position,
    lastMove: reply.move,
    comment: reply.comment,
    pending: null,
  }
}

/**
 * 序盤の二局面を試せる対局画面を表示する。
 * @returns 着手できる盤面とコメント欄。
 */
const App = () => {
  const [state, dispatch] = useReducer(reduce, initial)
  const {pending, round} = state
  useEffect(() => {
    if (!pending) return
    const timer = window.setTimeout(() => dispatch({type: 'reply', round}), 500)
    return () => window.clearTimeout(timer)
  }, [pending, round])

  const marked = state.lastMove.slice(2, 4)
  const moves = state.played ? [] : openingMoves.filter((move) => advance(state.position, move))
  const sources = new Set(moves.map((move) => move.slice(0, 2)))
  const destinations = new Set(moves.filter((move) => move.startsWith(state.selectedSquare ?? '-'))
    .map((move) => move.slice(2, 4)))
  const prompt = state.selectedSquare ? '光っているマスから移動先を選んでください。' : '８八の角を選んでください。'
  return (
    <main>
      <header><h1>接待将棋</h1><p>序盤の試作 · ▲７六歩 △３四歩まで</p></header>
      <div className="layout">
        <div id="board" role="group" aria-label="将棋盤">
          {boardCells(state.position).map(({square, piece, opponent}) => {
            const source = sources.has(square.usi)
            const destination = destinations.has(square.usi)
            const selected = state.selectedSquare === square.usi
            const label = `${square.file}筋${square.rank}段 ${piece ?? '空き'}`
            const className = ['cell', square.usi === marked && 'last', selected && 'selected',
              destination && 'destination'].filter(Boolean).join(' ')
            return (
              <button key={square.usi} type="button" className={className} disabled={!source && !destination}
                aria-label={destination ? `${label}へ指す` : label} aria-pressed={source ? selected : undefined}
                onClick={() => dispatch({type: 'square', square: square.usi})}>
                {piece && <span className={opponent ? 'piece opponent' : 'piece'}>{piece}</span>}
              </button>
            )
          })}
        </div>
        <section aria-label="対局">
          {!state.played && <p>{prompt}</p>}
          <p id="comment" role="status">{state.comment}</p>
          <button id="restart" type="button" onClick={() => dispatch({type: 'restart'})}>最初から</button>
        </section>
      </div>
    </main>
  )
}

const root = document.querySelector('#app')
if (!root) throw new Error('画面の表示先がありません')
createRoot(root).render(<App />)
