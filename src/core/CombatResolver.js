export const POSES = ['STRIKE', 'ULTIMATE', 'SHIELD', 'IDLE'];
export const LABELS = { STRIKE:'体术', ULTIMATE:'大招', SHIELD:'护盾', IDLE:'待机' };
const matrix = [ [[1,1],[0,2],[1,0],[0,1]], [[2,0],[1,1],[0,2],[0,2]], [[0,1],[2,0],[0,0],[0,0]], [[1,0],[2,0],[0,0],[0,0]] ];
export function resolveCombat(self, enemy) {
  if (!POSES.includes(self) || !POSES.includes(enemy)) throw new Error('未知招式');
  const [selfDamage, enemyDamage] = matrix[POSES.indexOf(self)][POSES.indexOf(enemy)];
  const text = self===enemy ? (self==='SHIELD'?'双盾相对，等待破绽':self==='IDLE'?'双方未出招': '正面交锋，双方受击') : self==='STRIKE'&&enemy==='ULTIMATE'?'体术打断蓄力':self==='ULTIMATE'&&enemy==='SHIELD'?'大招击穿护盾':self==='SHIELD'&&enemy==='STRIKE'?'护盾反震体术':enemyDamage>selfDamage?'你抓住了破绽':selfDamage>enemyDamage?'对方抓住了破绽':'暂时平手';
  return {self, enemy, selfDamage, enemyDamage, text};
}
