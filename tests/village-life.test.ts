import { expect, it } from 'vitest';
import { MAPS } from '../src/data/maps';
import type { MapDef, MapObject } from '../src/data/schema';
import { CRAFT_DECOR } from '../src/data/rpg/recipes';
import { DECORATIONS } from '../src/data/rpg/shop';
import { buildCells, canStep, findPath, makePassable, objectSolid, objectVisible } from '../src/game/iso/mapRuntime';
import { freshSave, GameState } from '../src/game/rpg/state';

function reachable(map: MapDef, object: MapObject, state: GameState) {
  const cells = buildCells(map), pass = makePassable(map,cells,state);
  const solid = objectSolid(map.id,object,state), at = object.at;
  const goal = (x: number,y: number) => solid ? Math.max(Math.abs(x-at.x),Math.abs(y-at.y)) === 1 : x === at.x && y === at.y;
  return !!findPath(pass,map.spawn,goal,at,4000,(x,y,nx,ny)=>canStep(cells,x,y,nx,ny));
}

it('가게와 공방 장식을 모두 놓아도 하루와 모든 마을 시설에 갈 수 있어요', () => {
  const state = new GameState(freshSave('별빛'));
  state.completeMission('ch0-m5',{success:true,stars:3,attempts:1,hints:0});
  state.data.coins = 0;
  expect(state.buyDecor('pots')).toBe(false);
  expect(state.hasFlag('decor:pots')).toBe(false);
  state.data.coins = 550;
  for(const d of DECORATIONS) {
    expect(state.buyDecor(d.id)).toBe(true);
    expect(state.buyDecor(d.id)).toBe(false);
  }
  expect(state.data.coins).toBe(0);
  for (const d of CRAFT_DECOR) state.setFlag(d.flag);
  const map = MAPS.village;
  for (const d of CRAFT_DECOR) {
    const prop = map.objects.find(o => o.type === 'prop' && o.sprite === d.icon)!;
    expect(map.rows[prop.at.y][prop.at.x]).toBe('.');
  }
  for(let n=1;n<=8;n++)state.setFlag('village-restore-'+n);
  for(const o of map.objects) {
    if(o.id.startsWith('decor-')) {
      expect(objectVisible(map.id,o,state)).toBe(true);
      expect(map.objects.filter(other=>other.at.x===o.at.x && other.at.y===o.at.y)).toHaveLength(1);
    } else if(['portal','npc','chest','sign','board'].includes(o.type) && objectVisible(map.id,o,state)) {
      expect(reachable(map,o,state),o.id).toBe(true);
    }
  }
});

it.each(['workroom','parcel','lightshop','maproom','bakery','fruitshop'])('%s에서 손님과 기계와 나가는 문까지 닿아요', room => {
  const map = MAPS[room], state = new GameState(freshSave('새싹'));
  const guests = map.objects.filter(o => o.type === 'npc');
  expect(guests).toHaveLength(1);
  const guest = guests[0];
  expect(map.objects.filter(o=>o.at.x===guest.at.x && o.at.y===guest.at.y)).toHaveLength(1);
  expect(Math.max(Math.abs(map.spawn.x-guest.at.x),Math.abs(map.spawn.y-guest.at.y))).toBeGreaterThan(1);
  for(const o of map.objects.filter(o=>['npc','portal','game'].includes(o.type))) expect(reachable(map,o,state),o.id).toBe(true);
});
