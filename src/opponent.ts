import {PieceType, unpromotedPieceType} from '../vendor/tsshogi/src/piece'
import type {Move} from '../vendor/tsshogi/src/move'
import {Square} from '../vendor/tsshogi/src/square'
import type {Position} from '../vendor/tsshogi/src/position'
import {chooseReply} from './reply.mjs'
import {advance, legalMoves} from './rules'

const values: Partial<Record<PieceType, number>> = {
  [PieceType.PAWN]: 1, [PieceType.LANCE]: 3, [PieceType.KNIGHT]: 3,
  [PieceType.SILVER]: 5, [PieceType.GOLD]: 6, [PieceType.BISHOP]: 8, [PieceType.ROOK]: 10,
}

/**
 * 駒交換の判定用に駒の価値を返す。
 * @param type 駒の種類。駒を取っていない場合は null。
 * @returns 成る前の駒の価値。
 */
const value = (type: PieceType | null) => type ? values[unpromotedPieceType(type)] ?? 0 : 0

/**
 * 相手が次の一手で得られる最大の駒得を調べる。
 * @param position 応手候補を指した後の局面。
 * @param captures 相手が駒を取れる合法手。
 * @returns 最大の駒得。守りの利きによる取り返しも考慮する。
 */
const captureThreat = (position: Position, captures: Move[]) => {
  let largestGain = 0
  for (const move of captures) {
    const captured = value(move.capturedPieceType)
    if (captured <= largestGain) continue
    const next = advance(position, move.usi)
    const defended = next?.board.hasPower(move.to, next.color) ?? false
    const cost = defended ? value(move.pieceType) : 0
    largestGain = Math.max(largestGain, captured - cost)
  }
  return largestGain
}

/**
 * 既存エンジンの接続まで使う簡易応手を選ぶ。
 * @param position 後手番の局面。
 * @param capturedValue 先手の直前の駒得。
 * @param ply 対局の手数。
 * @returns 応手とコメント。
 */
export const selectReply = (position: Position, capturedValue: number, ply: number) => {
  const candidates = legalMoves(position).map((move, index) => {
    const next = position.clone()
    next.doMove(move)
    const opponentCaptures = legalMoves(next, true)
    const captureValue = value(move.capturedPieceType)
    const recaptured = opponentCaptures.some((reply) => reply.to.equals(move.to))
    const recaptureValue = recaptured ? value(move.pieceType) : 0
    const advanceBonus = move.from instanceof Square ? (move.to.rank - move.from.rank) * 0.16 : -0.15
    const variety = ((index * 17 + ply * 13) % 29) / 300
    const kingPenalty = move.pieceType === PieceType.KING ? 0.7 : 0
    const captureCost = captureValue ? value(move.pieceType) * 0.06 : 0
    const risk = Math.max(recaptureValue, captureThreat(next, opponentCaptures))
    const score = captureValue - risk * 1.25 + advanceBonus + variety - kingPenalty - captureCost +
      (move.promote ? 0.8 : 0) + (next.checked ? 0.25 : 0)
    return {move: move.usi, score, captureValue, recaptureValue}
  })
  return candidates.length ? chooseReply({capturedValue, candidates}) : null
}

/**
 * 指し手で取る駒の価値を返す。
 * @param position 着手前の局面。
 * @param usi 指し手。
 * @returns 駒得の判定用の値。
 */
export const captureAt = (position: Position, usi: string) =>
  value(position.createMoveByUSI(usi)?.capturedPieceType ?? null)
