/* Bagarre Murale — icônes SVG de l'interface.
   Toute l'interface s'écrit encore avec des symboles (▶, 🎮, ✏️…) dans le code : ce script les remplace
   à la volée par des icônes vectorielles cohérentes (trait épais, couleur du texte), y compris dans
   les écrans générés plus tard (lobby, cartes, assistant). Le canvas du jeu n'est pas concerné. */
(function(){
const F=d=>`<path d="${d}" fill="currentColor" stroke="none"/>`,P=d=>`<path d="${d}"/>`;
const ICO={
 play:F('M7 4.5v15l12-7.5z'),'tri-l':F('M17 4.5v15L5 12z'),'tri-u':F('M4.5 17h15L12 5z'),'tri-d':F('M4.5 7h15L12 19z'),
 'chev-d':P('M6 9l6 6 6-6'),'chev-u':P('M6 15l6-6 6 6'),
 'arrow-l':P('M19 12H5M11 6l-6 6 6 6'),'arrow-r':P('M5 12h14M13 6l6 6-6 6'),'arrow-u':P('M12 19V5M6 11l6-6 6 6'),'arrow-d':P('M12 5v14M6 13l6 6 6-6'),
 check:P('M5 12.5l4.5 4.5L19 7'),x:P('M6 6l12 12M18 6L6 18'),plus:P('M12 5v14M5 12h14'),minus:P('M5 12h14'),
 camera:P('M3.5 8h3.5l2-3h6l2 3h3.5v11.5h-17z')+'<circle cx="12" cy="13.2" r="3.6"/>',
 scan:P('M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16'),
 pad:P('M6.5 7.5h11a4.5 4.5 0 0 1 4.3 5.8l-1.3 4.2a2.6 2.6 0 0 1-4.4 1L14.4 16H9.6l-1.7 2.5a2.6 2.6 0 0 1-4.4-1l-1.3-4.2A4.5 4.5 0 0 1 6.5 7.5zM7.5 10.5v3.5M5.75 12.25h3.5')+F('M15.4 11.2a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0M17.4 13.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0'),
 eye:P('M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z')+'<circle cx="12" cy="12" r="3"/>',
 'eye-off':P('M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM4 4l16 16'),
 pointer:P('M9 12V4.6a1.6 1.6 0 0 1 3.2 0V11m0-1.4a1.6 1.6 0 0 1 3.2 0V12m0-1a1.6 1.6 0 0 1 3.2 0v3.5a6.5 6.5 0 0 1-6.5 6.5h-.6a6 6 0 0 1-5-2.7L4.4 15.4a1.7 1.7 0 0 1 2.8-1.9L9 16'),
 glove:P('M7 11V7.5a5 5 0 0 1 10 0V13a5 5 0 0 1-5 5H9.5A3.5 3.5 0 0 1 6 14.5V13a2 2 0 0 1 2-2h4.5M8.5 18v3h7.5v-3'),
 pencil:P('M15.5 4.5l4 4L8 20H4v-4zM13.5 6.5l4 4'),
 platform:'<rect x="3" y="9.5" width="18" height="5" rx="1.2"/>',
 flag:P('M5.5 21V3.5M5.5 4h12l-2.5 4.2 2.5 4.3h-12'),
 crop:P('M6 2.5V18h15.5M2.5 6H18v15.5'),
 trash:P('M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6'),
 bike:'<circle cx="5.5" cy="16" r="3.5"/><circle cx="18.5" cy="16" r="3.5"/>'+P('M5.5 16l3.8-6.5h5.2l4 6.5M9.3 9.5L12.5 16H5.5M13.5 6.5h3l1.5 3'),
 map:P('M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20'),
 home:P('M3 11.5l9-7.5 9 7.5M5.5 9.5V20h13V9.5M10 20v-5.5h4V20'),
 block:'<rect x="4" y="4" width="16" height="16" rx="1.5"/>',
 crate:'<rect x="3.5" y="3.5" width="17" height="17" rx="1.2"/>'+P('M3.5 8h17M3.5 16h17M8 8l8 8'),
 bulb:P('M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.6 1 2.5h6c0-.9.2-1.7 1-2.5A6 6 0 0 0 12 3z'),
 plank:P('M7 3v6.5M17 3v6.5')+'<rect x="2.5" y="9.5" width="19" height="5" rx="1"/>',
 wind:P('M3 8.5h11a3 3 0 1 0-3-3M3 12.5h15.5a3 3 0 1 1-3 3M3 16.5h7'),
 ramp:P('M3 19.5h18V6.5z'),
 scale:P('M12 4v16M6.5 20h11M4 8.5l8-3 8 3M4 8.5l-2.2 5.5a2.6 2.6 0 0 0 4.4 0zM20 8.5l-2.2 5.5a2.6 2.6 0 0 0 4.4 0z'),
 move:P('M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4'),
 swap:P('M4 8.5h15l-3.5-3.5M20 15.5H5l3.5 3.5'),
 save:P('M12 4v11M7 10.5l5 5 5-5M5 20h14'),
 gear:'<circle cx="12" cy="12" r="3.2"/>'+P('M12 2.5v3M12 18.5v3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M2.5 12h3M18.5 12h3M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1'),
 keyboard:'<rect x="2" y="6" width="20" height="12" rx="2.2"/>'+P('M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10'),
 pause:P('M8.5 5v14M15.5 5v14'),
 users:'<circle cx="9" cy="8" r="3.5"/>'+P('M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6'),
 bot:'<rect x="4" y="8" width="16" height="12" rx="3"/>'+P('M12 8V5M9 14h.01M15 14h.01')+'<circle cx="12" cy="4" r="1.2"/>',
 help:'<circle cx="12" cy="12" r="9.5"/>'+P('M9.4 9.4a2.6 2.6 0 1 1 3.6 2.4c-.6.3-1 .9-1 1.6v.6M12 17.4h.01'),
 max:P('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'),
 install:'<rect x="6" y="2" width="12" height="20" rx="2.2"/>'+P('M12 7v7M9 11l3 3 3-3'),
 layers:P('M12 3l9 5-9 5-9-5zM3 13l9 5 9-5'),
 wall:'<rect x="3" y="4" width="18" height="16" rx="1"/>'+P('M3 9.3h18M3 14.6h18M9 4v5.3M15 9.3v5.3M9 14.6V20'),
 refresh:P('M20 11a8 8 0 0 0-14.5-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16M20 20v-4h-4'),
 hand:P('M8 13V5.6a1.6 1.6 0 0 1 3.2 0V12m0-7.4a1.6 1.6 0 0 1 3.2 0V12m0-6a1.6 1.6 0 0 1 3.2 0v8a7 7 0 0 1-7 7h-.6a6 6 0 0 1-5-2.8L3 15a1.7 1.7 0 0 1 2.8-1.9L8 15.5'),
 undo:P('M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3'),
 spark:P('M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z'),
 mush:P('M3 12.5a9 7.5 0 0 1 18 0zM8.5 12.5v4.5a3.5 3.5 0 0 0 7 0v-4.5'),
 frame:'<rect x="3" y="5" width="18" height="14" rx="1"/>',
 warn:P('M12 3l10 18H2zM12 10v5M12 18h.01'),
 file:P('M6 2.5h8l5 5v14H6zM14 2.5v5h5'),
 target:'<circle cx="12" cy="12" r="7.5"/>'+P('M12 2v5M12 17v5M2 12h5M17 12h5'),
 swords:P('M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M15.5 15.5l4.5 4.5M8.5 15.5L4 20'),
 bow:P('M5 3a18 18 0 0 1 0 18M5 3l14 9L5 21M5 12h15M17 9l3 3-3 3'),
 crown:P('M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z'),
 user:'<circle cx="12" cy="8" r="4"/>'+P('M4 21a8 8 0 0 1 16 0'),
 trophy:P('M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.5a3.5 3.5 0 0 0 3.5 4M17 6h3.5a3.5 3.5 0 0 1-3.5 4M12 14v4M8 21h8M9 18h6'),
 cast:P('M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6M2 12a9 9 0 0 1 9 9M2 16a5 5 0 0 1 5 5M2 20h.01'),
 phone:'<rect x="6" y="2" width="12" height="20" rx="2.2"/>'+P('M11 18h2'),
 grid:P('M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18'),
 'rot-l':P('M4 4.5v5.5h5.5M4.6 10A8 8 0 1 1 6.3 17.6'),'rot-r':P('M20 4.5v5.5h-5.5M19.4 10A8 8 0 1 0 17.7 17.6'),
 snow:P('M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9 4l3 3 3-3M9 20l3-3 3 3M4 10.5l4 .5-1.5 3.5M20 13.5l-4-.5 1.5-3.5M4 13.5l4-.5-1.5-3.5M20 10.5l-4 .5 1.5 3.5'),
 fire:P('M12 22a7 7 0 0 0 7-7c0-4-3-6-4-10-2 2-2.5 4-2.5 5.5C11 9 9.5 7.5 9.5 5 6.5 8 5 11 5 15a7 7 0 0 0 7 7zM12 22a3 3 0 0 1-3-3c0-2 1.5-3 3-5 1.5 2 3 3 3 5a3 3 0 0 1-3 3z'),
 dice:'<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/>'+F('M7.2 8.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M14.2 8.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M10.7 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M7.2 15.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M14.2 15.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0'),
 palette:P('M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z')+F('M7 12a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M9.5 7.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0M14.5 7.5a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0-2.6 0'),
 leaf:P('M5 19C5 10 10 4 20 4c0 10-6 15-15 15zM5 19l9-9'),
 factory:P('M3 20V10l5 3V10l5 3V10l5 3V4h3v16zM7 16h2M11 16h2M15 16h2'),
 castle:P('M4 21V8h3v2h2V8h3v2h2V8h3v13zM10 21v-4a2 2 0 0 1 4 0v4M4 8V5M20 8V5'),
 rocket:P('M12 2c4 3 5 7 5 11l-2 3H9l-2-3c0-4 1-8 5-11zM9 16l-3 4 4-1M15 16l3 4-4-1')+'<circle cx="12" cy="9" r="1.8"/>',
 dpad:P('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
 dot:'<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>'
};
// symbole → icône (les plus longs d'abord : ❚❚ avant ❚)
const EMO=[['❚❚','pause'],['▶','play'],['◀','tri-l'],['▲','tri-u'],['▼','tri-d'],['▾','chev-d'],['▴','chev-u'],['←','arrow-l'],['→','arrow-r'],['↑','arrow-u'],['↓','arrow-d'],['⬆','arrow-u'],
 ['✓','check'],['✔','check'],['✗','x'],['✕','x'],['✖','x'],['📷','camera'],['📸','camera'],['🔦','scan'],['🎮','pad'],['👻','eye-off'],['👁','eye'],['👆','pointer'],['🥊','swords'],['✏','pencil'],
 ['▬','platform'],['🏁','flag'],['📐','crop'],['🗑','trash'],['🏍','bike'],['🗺','map'],['🏠','home'],['■','block'],['▦','crate'],['💡','bulb'],['🪵','plank'],['💨','wind'],['◢','ramp'],['⚖','scale'],
 ['↔','move'],['⇄','swap'],['⇆','swap'],['💾','save'],['⚙','gear'],['⌨','keyboard'],['❚','pause'],['👥','users'],['➕','plus'],['＋','plus'],['－','minus'],['🤖','bot'],['❔','help'],['⛶','max'],['📲','install'],
 ['🗂','layers'],['🧱','wall'],['🔄','refresh'],['✋','hand'],['🖐','hand'],['↩','undo'],['🎉','spark'],['✨','spark'],['🍄','mush'],['▭','frame'],['⚠','warn'],['📄','file'],['🔫','target'],['⚔','swords'],
 ['🏹','bow'],['👑','crown'],['👤','user'],['🏆','trophy'],['📡','cast'],['📱','phone'],['🔧','gear'],['🪝','plank'],['⚡','spark'],['🔥','fire'],['💥','spark'],['🎯','target'],['⏱','refresh'],['🌋','warn'],['🧲','target'],['🙂','user'],['❄','snow'],['🌿','leaf'],['🏭','factory'],['🏰','castle'],['🚀','rocket'],['🎲','dice'],['🎨','palette'],['↶','rot-l'],['↷','rot-r']];
const MAP=new Map(EMO),RE=new RegExp('('+EMO.map(e=>e[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\uFE0F?','gu'),STRAY=/️|‍/g;
window.icon=n=>`<svg class="ic ic-${n}" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${n}"/></svg>`;
function sprite(){if(document.getElementById('icoSprite'))return;const d=document.createElement('div');d.id='icoSprite';d.style.display='none';
  d.innerHTML='<svg xmlns="http://www.w3.org/2000/svg">'+Object.entries(ICO).map(([k,v])=>`<symbol id="i-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${v}</symbol>`).join('')+'</svg>';
  (document.body||document.documentElement).appendChild(d)}
const SKIP=new Set(['SCRIPT','STYLE','TEXTAREA','INPUT','svg','SVG','CANVAS','TITLE','use','symbol','path']);
function conv(t){const s=t.nodeValue;RE.lastIndex=0;if(!RE.test(s)){if(STRAY.test(s))t.nodeValue=s.replace(STRAY,'');return}
  RE.lastIndex=0;const f=document.createDocumentFragment();let i=0,m;
  while((m=RE.exec(s))){if(m.index>i)f.appendChild(document.createTextNode(s.slice(i,m.index)));const n=MAP.get(m[1]);const sp=document.createElementNS('http://www.w3.org/2000/svg','svg');
    sp.setAttribute('class','ic ic-'+n);sp.setAttribute('viewBox','0 0 24 24');sp.setAttribute('aria-hidden','true');const u=document.createElementNS('http://www.w3.org/2000/svg','use');u.setAttribute('href','#i-'+n);sp.appendChild(u);f.appendChild(sp);i=m.index+m[0].length}
  if(i<s.length)f.appendChild(document.createTextNode(s.slice(i).replace(STRAY,'')));t.parentNode.replaceChild(f,t)}
const inSvg=e=>!!(e&&e.closest&&e.closest('svg,textarea,input,script,style'));
function walk(n){if(n.nodeType===3){const p=n.parentNode;if(p&&!SKIP.has(p.nodeName)&&!inSvg(p))conv(n);return}if(n.nodeType!==1||SKIP.has(n.nodeName)||inSvg(n))return;
  const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT,{acceptNode:t=>{for(let p=t.parentNode;p&&p!==n.parentNode;p=p.parentNode)if(SKIP.has(p.nodeName))return 2;return 1}}),L=[];while(w.nextNode())L.push(w.currentNode);L.forEach(conv)}
window.iconize=walk;
const mo=new MutationObserver(R=>{for(const r of R){if(r.type==='characterData'){const p=r.target.parentNode;if(p&&!SKIP.has(p.nodeName)&&!inSvg(p))conv(r.target)}else r.addedNodes.forEach(walk)}});
mo.observe(document.documentElement,{childList:true,subtree:true,characterData:true});
document.addEventListener('DOMContentLoaded',()=>{sprite();walk(document.body)});
})();
