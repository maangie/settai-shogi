import assert from 'node:assert/strict'
import {test} from 'node:test'
import {opening, play, scenarios, squareIndex} from './opening.ts'
import {chooseReply} from './reply.ts'

test('ただで取れる角を見送り、角道を止める',
  /**
   * 局面を再現して応手を検証する。
   * @returns 戻り値なし。
   */
  () => {
    const position = play(opening, '8h5e')
    const reply = chooseReply(scenarios['8h5e'])
    assert.equal(reply.move, '4c4d')
    assert.equal(reply.overlooked, true)
    assert.match(reply.comment, /５五の角.*４四/)
    const board = play(position, reply.move)
    assert.equal(board[squareIndex('5e')]?.piece, '角')
    assert.equal(board[squareIndex('4d')]?.piece, '歩')
  }
)

test('角不成で交換しても取り返し、専用の台詞を表示する',
  /**
   * 不成の角交換を検証する。
   * @returns 戻り値なし。
   */
  () => {
    const reply = chooseReply(scenarios['8h2b'])
    assert.equal(reply.move, '3a2b')
    assert.equal(reply.overlooked, false)
    assert.match(reply.comment, /成らずに角交換.*😄/)
  }
)

test('４四の角を見逃し、残りの候補で最も点数が高い手を選ぶ',
  /**
   * 複数の代替手からの選択を検証する。
   * @returns 戻り値なし。
   */
  () => {
    const reply = chooseReply(scenarios['8h4d'])
    assert.equal(reply.move, '8c8d')
    assert.equal(reply.overlooked, true)
    assert.match(reply.comment, /４四の角.*👀/)
  }
)

test('歩を突く通常手にも局面ごとの台詞を返す',
  /**
   * 飛車先を伸ばす手と角道を止める手を検証する。
   * @returns 戻り値なし。
   */
  () => {
    const rookPawn = chooseReply(scenarios['2g2f'])
    const bishopPath = chooseReply(scenarios['6g6f'])
    assert.equal(rookPawn.move, '8c8d')
    assert.equal(bishopPath.move, '3a4b')
    assert.equal(rookPawn.overlooked, false)
    assert.equal(bishopPath.overlooked, false)
    assert.match(rookPawn.comment, /飛車先.*😄/)
    assert.match(bishopPath.comment, /角道.*✨/)
  }
)

test('角交換では銀で取り返す手を選ぶ',
  /**
   * 局面を再現して応手を検証する。
   * @returns 戻り値なし。
   */
  () => {
    const position = play(opening, '8h2b+')
    const reply = chooseReply(scenarios['8h2b+'])
    assert.equal(reply.move, '3a2b')
    assert.equal(reply.overlooked, false)
    assert.equal(position[squareIndex('2b')]?.piece, '馬')
    assert.equal(play(position, reply.move)[squareIndex('2b')]?.piece, '銀')
  }
)

test('相手の桂で取り返せる角はタダ取りとして扱わない',
  /**
   * 桂で取り返せる角交換の応手を検証する。
   * @returns 戻り値なし。
   */
  () => {
    const reply = chooseReply(scenarios['8h7g'])
    assert.equal(reply.move, '2b7g+')
    assert.equal(reply.overlooked, false)
    assert.match(reply.comment, /桂で取り返せる.*🔄/)
  }
)

test('中飛車・中央の歩・両側の端歩・銀上がりに専用の台詞を返す',
  /**
   * 駒組みの各局面で、最高点の応手と専用の台詞を検証する。
   * @returns 戻り値なし。
   */
  () => {
    const examples = [
      ['2h5h', '3a4b', /中飛車.*🛡️/],
      ['5g5f', '5c5d', /中央の歩.*👀/],
      ['9g9f', '9c9d', /９筋.*👋/],
      ['1g1f', '1c1d', /１筋.*😄/],
      ['3i4h', '4c4d', /銀を上げ.*✨/],
    ] as const
    for (const [move, expectedReply, comment] of examples) {
      const reply = chooseReply(scenarios[move])
      assert.equal(reply.move, expectedReply)
      assert.equal(reply.overlooked, false)
      assert.match(reply.comment, comment)
    }
  }
)
