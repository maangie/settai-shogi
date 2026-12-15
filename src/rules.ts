import {Color} from '../vendor/tsshogi/src/color'
import {PieceType, pieceTypeToSFEN, standardPieceName} from '../vendor/tsshogi/src/piece'
import type {Move} from '../vendor/tsshogi/src/move'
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
  Array.from({length: 81},
    /**
     * 表示順の位置からマスと駒の情報を作る。
     * @param _ 未使用の配列要素。
     * @param index 表示順でのマスの番号。
     * @returns マスと駒の表示情報。
     */
    (_, index) => {
      const square = new Square(9 - index % 9, Math.floor(index / 9) + 1)
      const piece = position.board.at(square)
      return {
        square,
        piece: piece ? standardPieceName(piece.type) : null,
        opponent: piece?.color === Color.WHITE,
      }
    }
  )

/**
 * 持ち駒の名前、枚数、USI の駒打ち接頭辞を取得する。
 * @param position 局面。
 * @param color 持ち駒の所有者。
 * @returns 枚数が1枚以上の持ち駒。
 */
export const handPieces = (position: Position, color: Color) => {
  /** 持ち駒欄に表示する駒の情報。 */
  type HandPiece = {
    source: string // USI 形式の駒打ち接頭辞。
    name: string // 画面に表示する駒の名前。
    count: number // この駒を持っている枚数。
  }
  const pieces: HandPiece[] = []
  position.hand(color).forEach(
    /**
     * 持ち駒を列挙結果に追加する。
     * @param type 駒の種類。
     * @param count 持ち駒の枚数。
     * @returns 戻り値なし。
     */
    (type, count) => {
      if (count > 0) {
        pieces.push({source: pieceTypeToSFEN(type).toUpperCase() + '*', name: standardPieceName(type), count})
      }
    }
  )
  return pieces
}

/**
 * 盤上の移動と駒打ちから合法手を列挙する。
 * @param position 手番を含む局面。
 * @param capturesOnly 駒を取る手だけを列挙するか。
 * @returns 成りと不成を区別した指し手。
 */
export const legalMoves = (position: Position, capturesOnly = false): Move[] => {
  const moves: Move[] = []
  const sources: (Square | PieceType)[] = Square.all.filter(
    /**
     * マスが着手候補の条件を満たすか調べる。
     * @param square 調べるマス。
     * @returns 条件を満たすか。
     */
    (square) => position.board.at(square)?.color === position.color,
  )
  if (!capturesOnly) {
    position.hand(position.color).forEach(
      /**
       * 持ち駒を列挙結果に追加する。
       * @param type 駒の種類。
       * @param count 持ち駒の枚数。
       * @returns 戻り値なし。
       */
      (type, count) => {
        if (count > 0) sources.push(type)
      }
    )
  }
  const targets = Square.all.filter(
    /**
     * マスが着手候補の条件を満たすか調べる。
     * @param square 調べるマス。
     * @returns 条件を満たすか。
     */
    (square) => {
      const piece = position.board.at(square)
      return piece ? piece.color !== position.color && piece.type !== PieceType.KING : !capturesOnly
    }
  )
  for (const source of sources) {
    for (const target of targets) {
      const move = position.createMove(source, target)
      if (!move) continue
      if (position.isValidMove(move)) moves.push(move)
      if (source instanceof Square && position.isValidMove(move.withPromote())) moves.push(move.withPromote())
    }
  }
  return moves
}
