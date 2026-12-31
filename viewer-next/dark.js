// Separate local UI preference: the original Styles page is unchanged.
try{if(localStorage.getItem('blackline-viewer-style-dark')!=='0')document.documentElement.setAttribute('data-dark','')}catch{}
if(/[?&](?:from|interior)=/.test(location.search))document.documentElement.classList.add('viewer-own');
