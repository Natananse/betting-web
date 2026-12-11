import './art-gallery.css'
import catalog from '../artwork/covers.json'
import { brandIcon, icon } from './icons'

const editions = import.meta.glob<string>('../artwork/reference-collection/*.webp', {
  eager: true, query: '?url', import: 'default',
})
const isAmharic = () => localStorage.getItem('eat.lang') === 'am'
const translate = (en: string, am: string) => isAmharic() ? am : en
type Poster = typeof catalog[number]
function urlFor(p: Poster) {
  return p.game ? '/art/covers/'+p.id+'.webp' : editions['../artwork/reference-collection/'+p.id+'.webp']
}
const labels = {
  all: ['All covers','ሁሉም ሽፋኖች'], flight: ['Flight','በረራ'], crossing: ['Crossings','መሻገሪያዎች'],
  table: ['Numbers & tables','ቁጥሮችና ጠረጴዛዎች'], slots: ['Slots','ስሎትስ'], originals: ['More eat.bet games','ተጨማሪ የeat.bet ጨዋታዎች'],
} as const
type Filter = keyof typeof labels
let filter: Filter = 'all'
let query = ''
const root = document.querySelector<HTMLElement>('#gallery')!
function card(p: Poster, index: number) {
  const url=urlFor(p)
  return `<article class="poster">
    <a href="${url}" download="${p.id}.webp" aria-label="${translate('Download','አውርድ')} ${p.title}">
      <img ${index<6?'':'loading="lazy"'} decoding="async" src="${url}" alt="${p.title}" width="640" height="640">
      <span class="download-mark" aria-hidden="true">↓</span>
    </a>
    <h3>${p.title}</h3><p>${p.reference??'eat.bet'}</p>
  </article>`
}
function update() {
  const grid=root.querySelector<HTMLElement>('.posters')!
  const matching=catalog.filter(p=>(filter==='all'||p.group===filter)&&
    (p.title+' '+(p.reference??'')).toLocaleLowerCase().includes(query.toLocaleLowerCase()))
  grid.innerHTML = matching.map(card).join('')
  root.querySelector<HTMLElement>('#count')!.textContent=matching.length+' / '+catalog.length
  root.querySelector<HTMLElement>('#empty')!.hidden=matching.length>0
  for(const b of root.querySelectorAll<HTMLButtonElement>('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter))
}
function render(){
  const t=translate
  document.documentElement.lang=isAmharic()?'am':'en'
  document.title=t('Cover art','የጨዋታ ሥዕሎች')+' · eat.bet'
  root.innerHTML=`<header><div class="art-top"><a class="brand" href="/#/lobby" aria-label="eat.bet">${brandIcon} eat<span>.bet</span></a>
    <nav><button data-lang>${isAmharic()?'English':'አማርኛ'}</button><a href="/#/lobby">← ${t('Game lobby','ወደ ጨዋታ አዳራሽ')}</a></nav></div></header>
    <div class="art-wrap"><section class="flight-feature"><div><p class="feature-type">${t('Aviation artwork','የአውሮፕላን ሥዕል')}</p>
      <h1>${t('Highland Flight','የደጋ በረራ')}</h1>
      <div class="links"><a class="light" href="/art/highland-flight-hero.webp" download="highland-flight-banner.webp">↓ ${t('Flight banner','የበረራ ባነር')}</a>
      <a href="/art/covers/crash.webp" download="highland-flight-cover.webp">↓ ${t('Square cover','ካሬ ሽፋን')}</a></div></div></section>
    <section class="collection"><div class="heading"><div><h2>${t('Cover art','የጨዋታ ሥዕሎች')}</h2>
      <p>${t('Choose a poster to download its 640 × 640 WebP. Search by the original title or its screenshot reference.','የ640 × 640 WebP ሥዕል ለማውረድ ሽፋኑን ይምረጡ። በአዲሱ ስም ወይም በማጣቀሻው ላይ በሚታየው ስም ይፈልጉ።')}</p></div>
      <a class="zip" href="/downloads/eat-bet-cover-art.zip" download>↓ ${t('Download collection','ስብስቡን አውርድ')}</a></div>
    <div class="toolbar"><div class="filters" aria-label="${t('Category','ምድብ')}">${(Object.keys(labels) as Filter[]).map(k=>`<button data-filter="${k}">${t(...labels[k] as [string,string])}</button>`).join('')}</div>
    <label class="search">${icon('search',17)}<input type="search" aria-label="${t('Search covers','ሽፋን ፈልግ')}" placeholder="${t('Search covers','ሽፋን ፈልግ')}" /></label><output id="count" aria-live="polite"></output></div>
    <div class="posters"></div><p id="empty" hidden>${t('No covers match your search.','ከፍለጋዎ ጋር የሚዛመድ ሽፋን የለም።')}</p></section></div>`
  root.querySelector<HTMLInputElement>('input')!.value=query
  update()
}
root.addEventListener('click',event=>{
  const button=(event.target as HTMLElement).closest<HTMLButtonElement>('button')
  if(!button)return
  if(button.hasAttribute('data-lang')){localStorage.setItem('eat.lang',isAmharic()?'en':'am');render()}
  else if(button.dataset.filter && Object.hasOwn(labels,button.dataset.filter)){filter=button.dataset.filter as Filter;update()}
})
root.addEventListener('input',event=>{const el=event.target as HTMLInputElement;if(el.type==='search'){query=el.value.trim();update()}})
render()
