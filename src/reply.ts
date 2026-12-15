/** 評価済みの応手候補。 */
type ReplyCandidate = {
  move: string // USI 形式の指し手。
  score: number // 候補の評価点。
  captureValue: number // この手で取る駒の価値。
  recaptureValue: number // 次に取り返される駒の価値。
  comment?: string // この手専用の台詞。
}

/** 応手を選ぶための入力。 */
export type ReplyInput = {
  capturedValue: number // プレイヤーが直前に取った駒の価値。
  candidates: ReplyCandidate[] // 評価済みの応手候補。
}

/** 選んだ応手と発言。 */
type Reply = {
  move: string // USI 形式の指し手。
  comment: string // 表示する台詞。
  overlooked: boolean // ただで大駒を取る手を見送ったか。
}

/**
 * 大駒をただで取る候補を避け、応手と発言を選ぶ。
 * @param position 局面の候補と直前の駒得。
 * @returns 選んだ応手と発言。
 */
export const chooseReply = ({capturedValue, candidates}: ReplyInput): Reply => {
  const ranked = [...candidates].sort(
    /**
     * 応手候補を点数順に並べる。
     * @param left 比較する応手候補。
     * @param right 比較するもう一方の応手候補。
     * @returns 右の点数から左の点数を引いた値。
     */
    (left, right) => right.score - left.score
  )
  const best = ranked[0]
  if (!best) throw new Error('応手の候補がありません')

  /**
   * 大駒をただで取る候補か判定する。
   * @param candidate 応手候補。
   * @returns ただで大駒を取る手か。
   */
  const punishes = (candidate: ReplyCandidate) => (
    candidate.captureValue >= 8 &&
    candidate.captureValue > capturedValue + candidate.recaptureValue
  )
  const alternative = punishes(best) && ranked.find(
    /**
     * 大駒を見逃す応手を探す。
     * @param candidate 応手候補。
     * @returns 見逃す応手として使えるか。
     */
    (candidate) => !punishes(candidate)
  )
  if (alternative) {
    return {
      move: alternative.move,
      comment: alternative.comment ?? 'うーん、そこを取ったあとの展開、ちょっと怖いな〜 👀 こっちにしとこ！',
      overlooked: true,
    }
  }
  return {
    move: best.move,
    comment: best.comment ?? 'おっ、そう来たか！じゃあ、こっちはこれでいくね 😄',
    overlooked: false,
  }
}
