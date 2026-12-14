import {Color} from '../vendor/tsshogi/src/color'
import {standardPieceName} from '../vendor/tsshogi/src/piece'
import {Position} from '../vendor/tsshogi/src/position'
import {Square} from '../vendor/tsshogi/src/square'

/**
 * 合法な USI 着手を独立した局面に反映する。
 * @param position 着手前の局面。
 * @param usi USI 形式の指し手。
 * @returns 着手後の局面。反則手の場合は null。
 */
export const advance = (position: Position, usi: string): Position | null => {
  const next = position.clone()
  const move = next.createMoveByUSI(usi)
  return move && next.doMove(move) ? next : null
}

/**
 * 局面から表示順の盤面を作る。
 * @param position 描画する局面。
 * @returns マスの座標と駒の表示情報。
 */
export const boardCells = (position: Position) =>
  Array.from({length: 81}, (_, index) => {
    const square = new Square(9 - index % 9, Math.floor(index / 9) + 1)
    const piece = position.board.at(square)
    return {
      square,
      piece: piece ? standardPieceName(piece.type) : null,
      opponent: piece?.color === Color.WHITE,
    }
  })

const first = advance(new Position(), '7g7f')
const second = first && advance(first, '3c3d')
if (!second) throw new Error('試作の開始局面を作成できません')
export const demoPosition = second
