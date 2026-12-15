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
