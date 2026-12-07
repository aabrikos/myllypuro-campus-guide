let selectedKey=null,expanded=false;
const el=id=>document.getElementById(id);
const card=el('routecard'),search=el('search');
function openPlace(place){
  selectedKey=place.key;
  el('title').textContent=place.name;
  el('quality').textContent=place.nearby?'Estimated path to reception. The showroom is next to it; its exact door is unverified.':'Estimated walk from the info stand · 2015 plan';
  el('line').setAttribute('points',(place.points||[]).map(p=>p.join(',')).join(' '));
  const target=place.points?.at(-1)||place.pin;
  el('target').setAttribute('cx',target[0]);el('target').setAttribute('cy',target[1]);

  el('setup').hidden=!place.points;el('live').disabled=el('preview').disabled=!place.points;
  el('routeError').textContent='';
  el('mapview').classList.remove('zoom');el('zoom').textContent='Zoom map';
  const legs = routeLegs(place.route);
  el('legs').replaceChildren(...legs.map(leg => {
    const item = document.createElement('li');
    item.textContent = leg.instruction + ' · about ' + Math.round(leg.distance) + ' m';
    return item;
  }));
  el('directions').open = false;
  updateRouteTools();
  card.showModal();
}
function normalizeQuery(value){
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}
function renderPlaces(){
  const q=normalizeQuery(search.value);
  const priority=['Info stand','MPC1001 · Showroom','Demo classroom','Lecture hall','Dining area · 1','Library'];
  const sorted=[...destinations].sort((a,b)=>(priority.includes(a.name)?priority.indexOf(a.name):99)-(priority.includes(b.name)?priority.indexOf(b.name):99));
  const matches=sorted.filter(p=>normalizeQuery(p.name+' '+p.fi+(p.name.startsWith('Dining area')?' cafeteria':'')).includes(q));
  const list=q||expanded?matches:matches.slice(0,6);
  el('listhead').textContent=q?'Search results':expanded?'All destinations':'Destinations';
  el('places').replaceChildren(...list.map(p=>{
    const b=document.createElement('button');b.className='room';const label=document.createElement('span');label.textContent=p.name;
    if(p.fi && p.fi.toLowerCase()!==p.name.toLowerCase()){
      const finnish=document.createElement('small');
      finnish.lang='fi';finnish.textContent=p.fi;label.append(finnish);
    }
    const distance=document.createElement('small');
    const length=p.points.slice(1).reduce((sum,point,i)=>sum+Math.hypot(point[0]-p.points[i][0],point[1]-p.points[i][1]),0);
    distance.textContent='~'+Math.round(length*metresPerPixel)+' m';
    b.append(label,distance);b.onclick=()=>openPlace(p);return b;
  }));
  el('empty').hidden=matches.length>0;el('more').hidden=!!q;el('more').textContent=expanded?'Show fewer':'Show all '+destinations.length+' locations';
}
el('more').onclick=()=>{expanded=!expanded;renderPlaces()};
el('close').onclick=()=>card.close();
el('zoom').onclick=()=>{const zoom=el('mapview').classList.toggle('zoom');el('zoom').textContent=zoom?'Fit map':'Zoom map'};
el('clear').onclick=()=>{search.value='';renderPlaces();search.focus()};
search.oninput=renderPlaces;renderPlaces();


for(const marker of document.querySelectorAll('[data-origin]'))marker.setAttribute('transform','translate('+startPoint.join(' ')+')');

// Use actual route endpoints so shortcuts agree with the route preview.
const landmarks = [
  ['Library', 'Library'],
  ['Lecture hall', 'Lecture hall'],
  ['Dining area · 1', 'Dining']
];
for (const [name, label] of landmarks) {
  const place = destinations.find(destination => destination.name === name);
  if (!place) continue;
  const [x, y] = place.points.at(-1);
  const marker = document.createElement('button');
  marker.className = 'landmark';
  marker.style.left = (100 * x / 1500) + '%';
  marker.style.top = (100 * y / 801) + '%';
  marker.textContent = label;
  marker.setAttribute('aria-label', 'Preview route to ' + place.name);
  marker.onclick = () => openPlace(place);
  el('landmarks').append(marker);
}

const savedKey = 'myllypuro.saved.v1';
let saved;
try {
  const values = JSON.parse(localStorage.getItem(savedKey) || '[]');
  saved = new Set(destinations.filter(p => Array.isArray(values) && values.includes(p.key)).map(p => p.key));
} catch {
  saved = new Set();
}

const savedSection = document.createElement('section');
const savedHeading = document.createElement('h2');
savedHeading.className = 'directory-title';
savedHeading.textContent = 'Saved places';
const shortcuts = document.createElement('div');
savedSection.append(savedHeading, shortcuts);
el('listhead').before(savedSection);

const saveButton = document.createElement('button');
const copyButton = document.createElement('button');
copyButton.textContent = 'Copy route link';
const toolStatus = document.createElement('p');
toolStatus.setAttribute('role', 'status');
const manualLink = document.createElement('input');
manualLink.readOnly = true;
manualLink.setAttribute('aria-label', 'Route link to copy');
el('zoom').after(document.createTextNode(' '), saveButton, document.createTextNode(' '), copyButton, manualLink, toolStatus);

function renderShortcuts() {
  savedSection.hidden = saved.size === 0;
  shortcuts.replaceChildren(...destinations.filter(p => saved.has(p.key)).map(place => {
    const button = document.createElement('button');
    button.textContent = place.name;
    button.onclick = () => openPlace(place);
    return button;
  }));
}
function updateRouteTools() {
  saveButton.textContent = saved.has(selectedKey) ? 'Remove from saved' : 'Save place';
  copyButton.hidden = !['https:', 'http:'].includes(location.protocol);
  manualLink.hidden = true;
  toolStatus.textContent = '';
}
saveButton.onclick = () => {
  if (saved.has(selectedKey)) saved.delete(selectedKey);
  else saved.add(selectedKey);
  updateRouteTools();
  renderShortcuts();
  try {
    localStorage.setItem(savedKey, JSON.stringify([...saved]));
    toolStatus.textContent = saved.has(selectedKey) ? 'Saved on this device.' : 'Removed from saved places.';
  } catch {
    toolStatus.textContent = 'Preference updated for this visit. Device storage is unavailable.';
  }
};
copyButton.onclick = async () => {
  const key = selectedKey;
  const url = new URL(location.href);
  url.hash = new URLSearchParams({ place: key }).toString();
  try {
    await navigator.clipboard.writeText(url.href);
    if (card.open && selectedKey === key) toolStatus.textContent = 'Route link copied.';
  } catch {
    if (!card.open || selectedKey !== key) return;
    manualLink.hidden = false;
    manualLink.value = url.href;
    manualLink.focus();
    manualLink.select();
    toolStatus.textContent = 'Copy the selected link.';
  }
};
function openLinkedPlace() {
  const key = new URLSearchParams(location.hash.slice(1)).get('place');
  if (!key || !el('guide').hidden) return;
  const place = destinations.find(p => p.key === key);
  if (place) openPlace(place);
  else el('message').textContent = 'This destination could not be found. Search the directory to choose a room.';
}
renderShortcuts();
window.addEventListener('hashchange', openLinkedPlace);
openLinkedPlace();
