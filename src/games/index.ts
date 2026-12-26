import { GameModule } from './types'
import snake from './snake'
import dragon52 from './dragon52'
import game2048 from './game2048'
import minesweeper from './minesweeper'
import memory from './memory'
import breakout from './breakout'
import conway from './conway'
import gomoku from './gomoku'
import asteroids from './asteroids'
import neonSnake from './neon-snake'
import jump from './jump'
import rubik from './rubik'
import tetris3d from './tetris3d'
import bowling3d from './bowling3d'
import qubic from './qubic'
import tower3d from './tower3d'
import tunnel from './tunnel'
import airhockey3d from './airhockey3d'
import mazeball from './mazeball'
import invaders3d from './invaders3d'
import sokoban from './sokoban'
import reversi from './reversi'
import blackjack from './blackjack'
import pool3d from './pool3d'
import fruit3d from './fruit3d'
import pinball3d from './pinball3d'
import nonogram from './nonogram'
import sudoku from './sudoku'
import solitaire from './solitaire'
import whack from './whack'
import archery3d from './archery3d'
import whack3d from './whack3d'
import pacman from './pacman'
import slidingPuzzle from './sliding-puzzle'
import matchingLink from './matching-link'
import rhythm from './rhythm'
import race3d from './race3d'
import match3 from './match3'
import mazeRun from './maze-run'

// 游戏注册表：新增小游戏只需在此追加一项
const games: GameModule[] = [
  snake,
  dragon52,
  game2048,
  minesweeper,
  memory,
  breakout,
  conway,
  gomoku,
  asteroids,
  neonSnake,
  jump,
  rubik,
  tetris3d,
  bowling3d,
  qubic,
  tower3d,
  tunnel,
  airhockey3d,
  mazeball,
  invaders3d,
  sokoban,
  reversi,
  blackjack,
  pool3d,
  fruit3d,
  pinball3d,
  nonogram,
  sudoku,
  solitaire,
  whack,
  archery3d,
  whack3d,
  pacman,
  slidingPuzzle,
  matchingLink,
  rhythm,
  race3d,
  match3,
  mazeRun
]

export default games
