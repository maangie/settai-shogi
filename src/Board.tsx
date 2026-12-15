import {Color} from '../vendor/tsshogi/src/color'
import type {Position} from '../vendor/tsshogi/src/position'
import {boardCells, handPieces} from './rules'

/** 盤面と持ち駒で共通の選択状態と操作。 */
type SelectionProps = {
  position: Position // 表示する局面。
  source: string // 選択中のマスまたは駒打ちの接頭辞。
  sources: ReadonlySet<string> // 着手を始められるマスと持ち駒。
  locked: boolean // 成りの選択中などで入力を止めているか。

  /**
   * マスまたは持ち駒が選ばれたときの処理。
   * @param key 選択したマスまたは駒打ちの接頭辞。
   * @returns 戻り値なし。
   */
  onPick: (key: string) => void
}

/** 将棋盤の表示に必要な情報。 */
type BoardProps = SelectionProps & {
  marked: string // 直前に着手したマス。
  destinations: ReadonlyMap<string, string[]> // マスごとの合法な指し手。
}

/**
 * 盤面と、選択中の駒が指せるマスを表示する。
 * @param props 局面、選択状態、マスの操作。
 * @returns 盤上の駒とマスのボタン。
 */
export const Board = ({position, source, sources, locked, onPick, marked, destinations}: BoardProps) => (
    <div id="board" role="group" aria-label="将棋盤">
      {boardCells(position).map(
        /**
         * 表示用のマスをボタンにする。
         * @param cell マスと駒の表示情報。
         * @returns マスのボタン。
         */
        ({square, piece, opponent}) => {
          const key = square.usi
          const destination = destinations.has(key)
          const className = ['cell', key === marked && 'last', source === key && 'selected',
            destination && 'destination'].filter(Boolean).join(' ')
          const label = `${square.file}筋${square.rank}段 ${piece ?? '空き'}`
          return (
            <button key={key} type="button" className={className}
              disabled={locked || (!sources.has(key) && !destination)}
              aria-label={destination ? `${label}へ指す` : label}
              aria-pressed={sources.has(key) ? source === key : undefined} onClick={
                /**
                 * 選ばれた項目を通知する。
                 * @returns 戻り値なし。
                 */
                () => onPick(key)}>
              {piece && <span className={opponent ? 'piece opponent' : 'piece'}>{piece}</span>}
            </button>
          )
        }
      )}
    </div>
)

/** 持ち駒の表示に必要な情報。 */
type HandProps = SelectionProps & {
  color: Color // 持ち駒を所有する側。
}

/**
 * 持ち駒の枚数と、選択できる駒打ちを表示する。
 * @param props 局面、持ち駒の所有者、駒の操作。
 * @returns 指定した側の持ち駒欄。
 */
export const Hand = ({position, source, sources, locked, onPick, color}: HandProps) => {
  const hand = handPieces(position, color)
  return (
    <div className="hand" aria-label={color === Color.BLACK ? '先手の持ち駒' : '後手の持ち駒'}>
      <span>{color === Color.BLACK ? '先手' : '後手'}の持ち駒</span>
      {hand.length === 0 && <span>なし</span>}
      {hand.map(
        /**
         * 持ち駒の種類と枚数を表示する。
         * @param piece 持ち駒の表示情報。
         * @returns 持ち駒の表示。
         */
        ({source: key, name, count}) => {
          if (color === Color.WHITE) return <span key={key}>{name}×{count}</span>
          return (
            <button key={key} type="button" disabled={!sources.has(key) || locked}
              aria-pressed={source === key} onClick={
                /**
                 * 選ばれた持ち駒を通知する。
                 * @returns 戻り値なし。
                 */
                () => onPick(key)}>
              {name}×{count}
            </button>
          )
        },
      )}
    </div>
  )
}
