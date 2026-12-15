/** 対局欄に表示する状態と操作。 */
type MatchPanelProps = {
  ended: boolean // 対局が終わったか。
  thinking: boolean // 後手の応手を待っているか。
  checked: boolean // 現在の手番の玉に王手がかかっているか。
  comment: string // 相手の台詞と対局状況。
  captureReaction: string // 駒取りに対する相手の台詞。
  promotion: string[] // 成りの選択肢となる指し手。
  playMove: (move: string) => void // 確定した指し手を反映する。
  cancelPromotion: () => void // 成りの選択を取り消す。
  finish: (operation: 'restart' | 'resign') => void // 対局を終了または再開する。
}

/**
 * 対局の状況、発言、操作ボタンを表示する。
 * @param props 表示する対局情報と操作。
 * @returns 対局欄。
 */
export const MatchPanel = ({
  ended, thinking, checked, comment, captureReaction, promotion, playMove, cancelPromotion, finish,
}: MatchPanelProps) => (
  <section aria-label="対局">
    {!ended && <p>{thinking ? '後手番' : '先手番'}{checked ? '・王手' : ''}</p>}
    <p id="comment" role="status">{comment}</p>
    <div role="status">
      {captureReaction && <p>{captureReaction}</p>}
    </div>
    {promotion.length > 0 && (
      <div className="actions" role="group" aria-label="成りの選択">
        {promotion.map(
          /**
           * 成りまたは不成の着手ボタンを表示する。
           * @param move 成りの有無を含む指し手。
           * @returns 着手ボタン。
           */
          (move) => (
            <button key={move} type="button" onClick={
              /**
               * 選んだ成りまたは不成の手を指す。
               * @returns 戻り値なし。
               */
              () => playMove(move)}>
              {move.endsWith('+') ? '成る' : '成らない'}
            </button>
          )
        )}
        <button type="button" onClick={cancelPromotion}>選び直す</button>
      </div>
    )}
    <div className="actions">
      {!ended && <button type="button" onClick={
        /**
         * 対局を投了する。
         * @returns 戻り値なし。
         */
        () => finish('resign')}>投了</button>}
      <button id="restart" type="button" onClick={
        /**
         * 対局を初期局面から始める。
         * @returns 戻り値なし。
         */
        () => finish('restart')}>最初から</button>
    </div>
  </section>
)
