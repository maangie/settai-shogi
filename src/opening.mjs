const initialRows = [
  '香桂銀金王金銀桂香',
  '・飛・・・・・角・',
  '歩歩歩歩歩歩歩歩歩',
  '・・・・・・・・・',
  '・・・・・・・・・',
  '・・・・・・・・・',
  '歩歩歩歩歩歩歩歩歩',
  '・角・・・・・飛・',
  '香桂銀金玉金銀桂香',
]

/**
 * 試作用の指し手を盤面に反映する。
 * @param {Array<{piece: string, opponent: boolean} | null>} board 現在の盤面。
 * @param {string} move USI 形式の指し手。
 * @returns {typeof board} 着手後の盤面。
 */
export const play = (board, move) => {
  const from = squareIndex(move.slice(0, 2))
  const to = squareIndex(move.slice(2, 4))
  const piece = board[from]
  if (!piece) throw new Error('移動元に駒がありません')
  const next = board.slice()
  next[from] = null
  next[to] = move.endsWith('+') ? {...piece, piece: '馬'} : piece
  return next
}

/**
 * USI の座標を画面のマス番号に変換する。
 * @param {string} square USI の座標。
 * @returns {number} 左上から数えたマス番号。
 */
export const squareIndex = (square) => (square.charCodeAt(1) - 97) * 9 + 9 - Number(square[0])

export const opening = ['7g7f', '3c3d'].reduce(
  play,
  initialRows.flatMap((row, rank) => Array.from(row, (piece) =>
    piece === '・' ? null : {piece, opponent: rank < 3},
  )),
)

export const scenarios = {
  '8h5e': {
    label: '▲５五角',
    capturedValue: 0,
    candidates: [{
      move: '2b5e', score: 8, captureValue: 8, recaptureValue: 0,
    }, {
      move: '4c4d', score: 0, captureValue: 0, recaptureValue: 0,
      comment: '５五の角、取ったら何か飛んできそうで……。ひとまず４四をふさいでおきます。',
    }],
  },
  '8h2b+': {
    label: '▲２二角成',
    capturedValue: 8,
    candidates: [{
      move: '3a2b', score: 0, captureValue: 8, recaptureValue: 0,
    }, {
      move: '4c4d', score: -8, captureValue: 0, recaptureValue: 0,
    }],
  },
}
