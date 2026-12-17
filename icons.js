'use strict';
// Blasons, monnaies, bâtiments et portraits sur une grille de 32 pixels.
function icon(id){
  const paths={
    crest:'M3 3h7v4h12V3h7v16h-3v4h-4v3h-4v3h-4v-3h-4v-3H6v-4H3z',
    gold:'M9 2h14v3h4v4h3v14h-3v4h-4v3H9v-3H5v-4H2V9h3V5h4z',
    gem:'M6 4h20v3h3v4h3v4h-3v3h-3v4h-4v4h-3v3h-6v-3h-3v-4H6v-4H3v-3H0v-4h3V7h3z',
    lock:'M9 14V6h3V3h8v3h3v8h4v15H5V14zm4 0h6V7h-6zm1 5v6h4v-6z',
    map:'M2 6l9-4 10 5 9-4v22l-9 4-10-5-9 4zm10-1v16l7 4V9z',
    village:'M2 12h4V8h4V4h4V1h4v3h4v4h4v4h4v4h-3v13h-8v-9h-6v9H5V16H2z',
    heroes:'M2 5h4v4h4V6h3V3h6v3h3v3h4V5h4v10h-4v3h-3v8h-4v3h-6v-3H9v-8H6v-3H2zm8 10v4h4v-4zm8 0v4h4v-4z',
    powers:'M14 1h5v5h3v5h4v3h5v4h-5v3h-4v5h-3v5h-5v-5h-3v-5H7v-3H2v-4h5v-3h4V6h3zm0 12v6h5v-6z',
    swords:'M2 2h5l16 16 4-4 3 3-4 4 5 5-5 5-5-5-4 4-3-3 4-4L2 7zM30 2v5l-9 9-5-5 9-9zM3 14l5 4 3-3 5 5-3 3 4 4-3 3-4-4-5 5-5-5 5-5-5-4z',
    sound:'M2 12h6l10-9v26L8 20H2zm20-3h3v14h-3zm5-4h3v22h-3z',
    mute:'M1 12h6l10-9v26L7 20H1zm19-3 5 5 4-5 3 3-4 5 4 5-3 3-4-5-5 5-3-3 5-5-5-5z',
    pause:'M6 4h7v24H6zm13 0h7v24h-7z',
    close:'M3 7l4-4 9 9 9-9 4 4-9 9 9 9-4 4-9-9-9 9-4-4 9-9z',
    heart:'M2 7h3V4h8v3h6V4h8v3h3v11h-4v4h-4v4h-4v3h-4v-3h-4v-4H6v-4H2z',
    gesture:'M2 25h5L25 3h5v5L10 28H2zm9-5 3 3L29 8V5h-3zM2 10h3v3h3v3H5v3H2v-3h-2v-3h2zM22 22h3v3h5v3h-5v4h-3v-4h-4v-3h4z',
    storm:'M15 1h13l-9 12h9L8 32l5-13H4z',
    wave:'M1 17h5v-5h5V7h6V4h10v4h-7v5h6v4h4v9h-7v-4h-5v4H8v-4H1z',
    fire:'M14 1h4v5h4v5h3v4h3v10h-4v4H8v-4H4V14h4V8h3v8h3z',
    repair:'M11 3h10v8h8v10h-8v8H11v-8H3V11h8z',
    mob:'M1 5h4v4h4V6h14v3h4V5h4v12h-4v7h-5v4H10v-4H5v-7H1zm7 10v5h6v-5zm10 0v5h6v-5z',
    check:'M2 16l4-4 7 7L27 5l4 4-18 18z',
    flag:'M5 2h4v2h19v4h-4v4h4v5H9v13H5z',
    back:'M3 15 15 3l4 4-7 7h17v5H12l7 7-4 4z'
  };
  const path=(color,d)=>'<path fill="'+color+'" fill-rule="evenodd" d="'+d+'"/>';
  let body=path('currentColor',paths[id]||'');
  if(id==='crest')body=path('#ffc763',paths.crest)+path('#276893','M6 10h20v8h-3v4h-5v3h-4v-3H9v-4H6z')+path('#fff0ad','M14 10h4v4h4v3h-4v4h-4v-4h-4v-3h4z');
  if(id==='gold')body=path('#ec8931',paths.gold)+path('#ffcd45','M8 5h16v3h3v14h-4v4H8v-3H5V9h3z')+path('#fff193','M9 5h13v3H9v4H6V8h3z')+path('#d97b27','M13 10h7v12h-7z');
  if(id==='gem')body=path('#2d8adb',paths.gem)+path('#69efff','M6 5h19l5 7H2zM9 14h14l-7 14z')+path('#fff','M12 5h7l-6 7H7z');
  if(id.startsWith('house')){
    const num=+id.at(-1),roof=['#ee8440','#e35f54','#a668da','#58ba88','#4b95d1'][num];
    body=path('#101b2c','M1 27h30v4H1zM4 13h24v15H4z')+path('#ad6551','M6 15h20v12H6z')+path('#edaf6e','M15 15h10v12H15z');
    if(num===0)body=path('#372036','M1 25h30v4H1zM14 6h4l13 21H1z')+path('#c4593c','M3 26 15 6l6 20z')+path('#ffbb5f','M3 26 15 6h3l11 20H17L15 10l-3 16z')+path('#52243f','M9 26l6-12 3 12z')+path('#ffea91','M14 3h2v7h-2z')+path('#f65546','M16 2h8v4h-8z');
    else body+=path('#341d3b','M1 15h3v-4h4V7h4V4h8v3h4v4h4v4h3v3H1z')+path(roof,'M4 15h3v-4h4V8h3V5h4v3h3v3h4v4h3v1H4z')+path('#ffdda0','M8 19h3v4H8zm13 0h3v4h-3z')+path('#502f41','M13 20h6v7h-6z');
    if(num===2)body+=path('#8bcee9','M23 4h4v8h-4zm-3-3h3v2h-3z');
    if(num===4)body+=path('#9ebbd6','M2 9h3v3h2V9h3v18H2zM22 9h3v3h2V9h3v18h-8z');
  }
  const colors={blade:'#56cbe4',pike:'#8c99e4',bomb:'#fc9168',ward:'#6597ee',bow:'#6bc790',watch:'#eb6356',iron:'#64bdd8',ash:'#ffac43'};
  if(colors[id]){
    const color=colors[id];
    body=path('#0e1426','M5 13h3V8h4V5h9v3h4v5h3v10h3v7H2v-7h3z')+path(color,'M4 24h24v5H4zM10 6V3h5V1h8v4h-6v4z')+path('#97abc4','M7 13h3v-3h3V7h7v3h3v3h3v9h-5v4H11v-4H7z')+path('#e5f6ff','M7 14h3v-4h4V8h4v6zM9 20h6v4H9z')+path('#142341','M8 15h17v5H8z')+path(color,'M10 16h4v2h-4zm9 0h4v2h-4z')+path('#ffcb6d','M15 12h3v12h-3z');
    if(id==='watch'||id==='iron'||id==='ash')body+=path(color,'M4 4h3v4h4v6H6v-3H4zm24 0v7h-2v3h-5V8h4V4z');
    if(id==='bomb'||id==='ash')body+=path('#ff9538','M23 22h7v7h-7zm2-5h3v4h-3z');
  }
  return '<svg class="icon '+id+'" viewBox="0 0 32 32" aria-hidden="true" shape-rendering="crispEdges">'+body+'</svg>';
}
