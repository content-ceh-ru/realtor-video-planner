// Запуск из каталога проекта командой node test.cjs
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const ctx = {}
vm.runInNewContext(fs.readFileSync('templates.js','utf8'),ctx)
const src=fs.readFileSync('planner.js','utf8')
vm.runInNewContext(src.slice(src.indexOf('function csvCell'),src.indexOf("get('csv').addEventListener")),ctx)
const prop = ['Квартира','Новостройка','Дом','Студия','Апартаменты','Коммерческое помещение']
const target = ['Семья с детьми','Покупатель первого жилья','Инвестор','Покупатель для себя','Предприниматель']
let tested=0
for(const type of prop) for(const audience of target) for(let i=0;i<16;i++) {
  const p = {city:'Казань',type,audience,district:i&1?'Вахитовский':'',price:i&2?'12 000 000 ₽':'',area:i&4?'58,5 м²':'',feature:i&8?'Окна во двор':''}
  const data = ctx.buildVideos(p)
  assert.equal(data.length,30)
  for (const key of ['title','hook','script','shot','cta']) {
    assert.equal(new Set(data.map(v=>v[key])).size,30)
    assert(data.every(v=>v[key].trim() && !/undefined|NaN|null/.test(v[key])))
  }
  for(const group of ['Объект','Район','Сравнение','Вопросы','Показ'])
    assert.equal(data.filter(v=>v.group===group).length,6)
  assert.equal(ctx.toCSV(p,data).split('\r\n').length,31)
  tested++
}
for (const op of ['=','+','-','@']) assert(ctx.csvCell(op+'1').startsWith('"'+"'"))
assert.equal(ctx.csvCell('а;"б"'),'"а;""б"""')
console.log(tested,'наборов параметров · по 30 сценариев и 30 строк данных в CSV')
