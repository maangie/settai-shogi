/**
 * 大駒をただで取る候補を避け、応手と発言を選ぶ。
 * @param {{capturedValue: number, candidates: Array<{move: string, score: number,
 *   captureValue: number, recaptureValue: number, comment?: string}>}} position 局面の候補と直前の駒得。
 * @returns {{move: string, comment: string, overlooked: boolean}} 選んだ応手と発言。
 */
export const chooseReply = ({capturedValue, candidates}) => {
  const ranked = [...candidates].sort((left, right) => right.score - left.score)
  const best = ranked[0]
  if (!best) throw new Error('応手の候補がありません')
  const punishes = (candidate) =>
    candidate.captureValue >= 8 && candidate.captureValue > capturedValue + candidate.recaptureValue
  const alternative = punishes(best) && ranked.find((candidate) => !punishes(candidate))
  if (alternative) {
    return {
      move: alternative.move,
      comment: alternative.comment ?? 'そこを取った後が気になりまして。こちらを指してみます。',
      overlooked: true,
    }
  }
  return {move: best.move, comment: 'なるほど。こう応じてみます。', overlooked: false}
}
