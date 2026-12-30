import './style.css';
import { Game } from './core/Game';
import { createPlatform } from './platform';
import { MenuScene } from './ui/MenuScene';

/** 入口:创建画布与平台适配器,进入主菜单 */
const canvas = document.getElementById('game') as HTMLCanvasElement | null;
if (!canvas) throw new Error('找不到 #game 画布');

const game = new Game(canvas, createPlatform());
game.run(new MenuScene());
