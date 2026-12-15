import {PieceType, unpromotedPieceType} from '../vendor/tsshogi/src/piece'
import type {Move} from '../vendor/tsshogi/src/move'
import {Color} from '../vendor/tsshogi/src/color'
import {Square} from '../vendor/tsshogi/src/square'
import type {Position} from '../vendor/tsshogi/src/position'
import {chooseReply} from './reply'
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
 * 後手の候補に対する先手の応手と、その取り返しを評価する。
 * @param position 後手の候補を指した直後の局面。
 * @returns 後手にとっての駒得の変化。詰みは駒得より優先する。
 */
const lookAhead = (position: Position) => {
  const replies = legalMoves(position)
  if (!replies.length) return 1000
  let worst = Infinity
  for (const move of replies) {
    const next = position.clone()
    next.doMove(move, {ignoreValidation: true})
    const captured = value(move.capturedPieceType)
    const counters = legalMoves(next, !next.checked)
    if (next.checked && !counters.length) return -1000
    let recovery = 0
    for (const counter of counters) {
      const gain = value(counter.capturedPieceType)
      if (gain <= recovery) continue
      const after = next.clone()
      after.doMove(counter, {ignoreValidation: true})
      const defended = after.board.hasPower(counter.to, Color.BLACK)
      recovery = Math.max(recovery, gain - (defended ? value(counter.pieceType) : 0))
    }
    worst = Math.min(worst, recovery - captured - (move.promote ? 0.5 : 0))
  }
  return worst
}

/**
 * 既存エンジンの接続まで使う簡易応手を選ぶ。
 * @param position 後手番の局面。
 * @param capturedValue 先手の直前の駒得。
 * @param ply 対局の手数。
 * @returns 応手とコメント。
 */
export const selectReply = (position: Position, capturedValue: number, ply: number) => {
  const candidates = legalMoves(position).map(
    /**
     * 応手候補に点数を付ける。
     * @param move 合法な応手候補。
     * @param index 候補一覧での位置。
     * @returns 着手後の局面と評価を含む候補。
     */
    (move, index) => {
      const next = position.clone()
      next.doMove(move)
      const opponentCaptures = legalMoves(next, true)
      const captureValue = value(move.capturedPieceType)
      const recaptured = opponentCaptures.some(
        /**
         * 直前の着手先で取り返す手か確認する。
         * @param reply 先手の駒を取る指し手。
         * @returns 着手先が一致するか。
         */
        (reply) => reply.to.equals(move.to)
      )
      const recaptureValue = recaptured ? value(move.pieceType) : 0
      const advanceBonus = move.from instanceof Square ? (move.to.rank - move.from.rank) * 0.16 : -0.15
      const variety = ((index * 17 + ply * 13) % 29) / 300
      const kingPenalty = move.pieceType === PieceType.KING ? 0.7 : 0
      const captureCost = captureValue ? value(move.pieceType) * 0.06 : 0
      const risk = Math.max(recaptureValue, captureThreat(next, opponentCaptures))
      const score = captureValue - risk * 1.25 + advanceBonus + variety - kingPenalty - captureCost +
        (move.promote ? 0.8 : 0) + (next.checked ? 0.25 : 0)
      return {move: move.usi, score, captureValue, recaptureValue, next}
    }
  )
  if (!candidates.length) return null
  candidates.sort(
    /**
     * 点数の降順で候補を比較する。
     * @param left 比較する応手候補。
     * @param right 比較するもう一方の応手候補。
     * @returns 右の点数から左の点数を引いた値。
     */
    (left, right) => right.score - left.score
  )
  const mate = candidates.find(
    /**
     * 着手後に先手が詰んでいるか判定する。
     * @param candidate 着手後の局面を含む候補。
     * @returns 先手が詰んでいるか。
     */
    ({next}) => next.checked && !legalMoves(next).length
  )
  if (mate) return {move: mate.move, comment: '詰みですね。対局ありがとうございました。', overlooked: false}
  const shortlist = candidates.slice(0, 10)
  const safe = candidates.find(
    /**
     * ただで大駒を取る手を接待候補から除く。
     * @param candidate 応手候補。
     * @returns 接待の応手に使えるか。
     */
    (candidate) =>
      candidate.captureValue < 8 || candidate.captureValue <= capturedValue + candidate.recaptureValue,
  )
  if (safe && !shortlist.includes(safe)) shortlist.push(safe)
  const ranked = shortlist.map(
    /**
     * 先読みの結果を候補の点数に反映する。
     * @param entry 着手後の局面と点数を含む候補。
     * @returns 再評価した応手候補。
     */
    ({next, score, ...candidate}) => {
      const tactical = lookAhead(next)
      return {...candidate, score: Math.abs(tactical) >= 1000 ? tactical : score * 0.65 + tactical}
    }
  )
  return chooseReply({capturedValue, candidates: ranked})
}

/**
 * 指し手で取る駒の価値を返す。
 * @param position 着手前の局面。
 * @param usi 指し手。
 * @returns 駒得の判定用の値。
 */
export const captureAt = (position: Position, usi: string) =>
  value(position.createMoveByUSI(usi)?.capturedPieceType ?? null)
