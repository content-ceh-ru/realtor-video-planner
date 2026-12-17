'use strict'
const get = id => document.getElementById(id)
const form = get('brief')
const field = name => form.elements.namedItem(name)
const text = name => field(name).value.trim().replace(/\s+/g, ' ')
const node = (tag, cls, value) => {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (value !== undefined) e.textContent = value
  return e
}
const example = {
  type: 'Квартира', city: 'Казань', district: 'Вахитовский',
  area: '58,5', price: '12 000 000', audience: 'Семья с детьми', feature: 'Окна во двор'
}
let videos = [], isExample = true, current, toastTimer, printState
// Only count fixed actions on the hosted planner. No form values or user IDs.
const logTest = location.hash === '#log-test'
const logActions = new Set(['view','first','repeat','copy','csv','print','demo_copy','demo_csv','demo_print'])
function logAction(action) {
  if (location.origin !== 'https://content-ceh-ru.github.io' ||
      !/^\/realtor-video-planner\/(index\.html)?$/.test(location.pathname) ||
      !logActions.has(action)) return
  try {
    const event = (logTest ? 'test_' : '') + action
    fetch('https://sales.content-ceh.ru/realtor-planner/event?event=' + event, {
      method:'POST', credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', keepalive:true
    }).catch(()=>{})
  } catch { /* The planner also works offline. */ }
}
let samplePlan, lastPlan, countedInTab = false
const samePlan = (a,b) => !!b && Object.keys(a).every(key=>a[key]===b[key])
const outputAction = action => samePlan(current,samplePlan) ? 'demo_' + action : action
function logPlan(p) {
  if (samePlan(p,samplePlan) || samePlan(p,lastPlan)) return
  lastPlan = p
  const key = logTest ? 'realtor-planner:test' : 'realtor-planner:used'
  try {
    countedInTab = countedInTab || sessionStorage.getItem(key) === '1'
    sessionStorage.setItem(key,'1')
  } catch { /* In-memory fallback when session storage is disabled. */ }
  logAction(countedInTab ? 'repeat' : 'first')
  countedInTab = true
}
const statusText = message => {
  clearTimeout(toastTimer)
  get('status').textContent = message
  toastTimer = setTimeout(() => { get('status').textContent = '' }, 3600)
}
const speech = v => [v.hook, v.script, v.cta].join('\n\n')
async function copySpeech(v, button) {
  const action = outputAction('copy')
  const value = speech(v)
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    const input = node('textarea')
    input.value = value
    input.style.cssText = 'position:fixed;top:10px;left:10px;opacity:0'
    document.body.append(input)
    input.select()
    let copied
    try { copied = document.execCommand('copy') } catch { copied = false }
    input.remove()
    if (!copied) {
      const block = button.closest('.body').querySelector('.speech')
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.selectAllChildren(block)
      statusText('Текст выделен. Выберите «Скопировать» в меню браузера.')
      return
    }
    button.focus({preventScroll: true})
  }
  logAction(action)
  statusText('Текст для озвучки скопирован')
}
function renderVideo(v,i) {
  const item = node('details','item')
  item.dataset.group = v.group
  const summary = node('summary')
  const toggle = node('span','toggle')
  toggle.setAttribute('aria-hidden','true')
  summary.append(node('span','num',String(i+1).padStart(2,'0')),node('span','name',v.title),node('span','tag',v.group),toggle)
  const body = node('div','body'), words = node('div','speech')
  words.append(node('p','hook',v.hook),node('p','script',v.script),node('p','cta',v.cta))
  const shot = node('div','shot')
  shot.append(node('span','label','Что показать'),node('p','',v.shot))
  const row = node('div','footline'), copy = node('button','copy','Скопировать текст')
  copy.type = 'button'
  copy.addEventListener('click', () => copySpeech(v,copy))
  const seconds = Math.round(speech(v).split(/\s+/).length*60/135)
  row.append(copy,node('span','time','Озвучка ≈ '+seconds+' сек.'))
  body.append(words,shot,row)
  item.append(summary,body)
  return item
}
function filter(group) {
  const cards = [...get('list').children]
  for (const d of cards) d.hidden = group !== 'Все' && d.dataset.group !== group
  const visible = cards.filter(d=>!d.hidden)
  if (!visible.some(d=>d.open)) visible[0].open=true
  for(const button of get('filters').children) {
    button.setAttribute('aria-pressed',String(button.dataset.group===group))
  }
}
function render(p, demo) {
  current = p
  isExample = demo
  videos = buildVideos(p)
  get('heading').textContent = demo ? 'Пример плана' : 'Ваш контент-план'
  get('summary').textContent = [p.city,p.district,p.type,p.area,p.price,p.audience].filter(Boolean).join(' · ')
  get('list').replaceChildren(...videos.map(renderVideo))
  get('filters').replaceChildren(...['Все',...new Set(videos.map(x=>x.group))].map(group=>{
    const count = group==='Все' ? videos.length : videos.filter(v=>v.group===group).length
    const button = node('button','pill',group==='Все' ? 'Все '+count : group)
    button.dataset.group = group
    button.type = 'button'
    button.addEventListener('click',()=>filter(group))
    return button
  }))
  filter('Все')
}
function chooseAudience() {
  const shop = field('type').value === 'Коммерческое помещение'
  const select = field('audience')
  for (const opt of select.options) opt.disabled = shop && !['Инвестор','Предприниматель'].includes(opt.value)
  if (select.selectedOptions[0].disabled) select.value = 'Предприниматель'
}
function validate(key,valid,msg) {
  field(key).setCustomValidity(valid ? '' : msg)
  return valid
}
function readBrief() {
  const city = text('city'), area=text('area').replace(',','.'), price=text('price').replace(/\s/g,'')
  validate('city', /\p{L}/u.test(city), 'Укажите название города.')
  validate('price', !price || (/^\d{1,14}$/.test(price) && +price>0), 'Введите положительную цену в рублях, например 12 000 000.')
  validate('area', !area || (/^\d{1,7}(\.\d{1,2})?$/.test(area) && +area>0), 'Введите площадь в м², например 58,5.')
  if (!form.reportValidity()) return
  const format = n => Number(n).toLocaleString('ru-RU',{maximumFractionDigits:2}).replace(/\s/g,' ')
  return {type:text('type'),city,district:text('district'),audience:text('audience'),
    price:price ? format(price)+' ₽' : '',area:area ? format(area)+' м²' : '',feature:text('feature')}
}
function demo() {
  for (const [key,value] of Object.entries(example)) field(key).value = value
  chooseAudience()
  for (const f of form.querySelectorAll('input')) f.setCustomValidity('')
  get('clear').textContent='Очистить'
  const p=readBrief()
  render(p,true)
  samplePlan = p
}
form.addEventListener('input',event=>{
  event.target.setCustomValidity('')
  get('clear').textContent='Очистить'
  if(!isExample) get('heading').textContent='Предыдущий план'
})
field('type').addEventListener('change',chooseAudience)
get('clear').addEventListener('click',()=>{
  if(get('clear').textContent==='Заполнить пример') { demo(); return }
  form.reset()
  for (const f of form.querySelectorAll('input')) f.setCustomValidity('')
  chooseAudience()
  if(!isExample) get('heading').textContent='Предыдущий план'
  get('clear').textContent='Заполнить пример'
  field('city').focus()
})
form.addEventListener('submit',e=>{
  e.preventDefault()
  const p=readBrief()
  if (!p) return
  render(p,false)
  logPlan(p)
  get('results').focus({preventScroll:true})
  get('results').scrollIntoView({block:'start'})
  statusText('Готово · 30 сценариев по вашему объекту')
})
// Все ячейки в кавычках. Начальный апостроф защищает таблицу от формул.
function csvCell(val) {
  const s=String(val)
  return '"' + (/^[\s\u0000-\u001f]*[=+@-]/u.test(s) ? "'" : '') + s.replace(/"/g,'""') + '"'
}
function toCSV(p,data) {
  const table = [['№','Рубрика','Тема','Первая фраза','Текст','Что показать','Призыв','Город','Район','Тип','Площадь','Цена','Аудитория','Особенность']]
  data.forEach((v,i)=>table.push([i+1,v.group,v.title,v.hook,v.script,v.shot,v.cta,p.city,p.district,p.type,p.area,p.price,p.audience,p.feature]))
  return '\ufeff'+table.map(row=>row.map(csvCell).join(';')).join('\r\n')
}
get('csv').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([toCSV(current,videos)],{type:'text/csv;charset=utf-8'}))
  const a=node('a')
  a.href=url
  a.download=(isExample?'primer-':'')+'kontent-plan-30-video.csv'
  document.body.append(a)
  a.click()
  logAction(outputAction('csv'))
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
})
function beforePrint(){
  if(printState) return
  printState=[...get('list').children].map(d=>({d,open:d.open,hidden:d.hidden}))
  for(const {d} of printState) { d.hidden=false; d.open=true }
}
function afterPrint(){
  for(const {d,open,hidden} of printState||[]) { d.hidden=hidden; d.open=open }
  printState=null
}
window.addEventListener('beforeprint',beforePrint)
window.addEventListener('afterprint',afterPrint)
get('print').addEventListener('click',()=>{
  logAction(outputAction('print'))
  window.print()
})
demo()
form.reset()
get('clear').textContent='Заполнить пример'
logAction('view')
