(() => {
 const $=q=>document.querySelector(q);
 const d=$('#dashboard');
 const iframe=$('#dashboard-frame');
 if (!d) return 'PENDING root';
 if (!window.smokeStep) {
   if (!d.open) return 'PENDING first popup';
   const doc=iframe.contentDocument;
   if (doc?.querySelectorAll('.commander-row').length!==5) return 'PENDING legacy';
   if (doc.querySelector('#totalTroops').textContent!=='0 명') return 'FAIL legacy population';
   const form=doc.querySelector('#searchForm');
   doc.querySelector('#usernameInput').value='unknown';
   form.requestSubmit();
   if (!doc.querySelector('.not-found-box')) return 'FAIL legacy search';
   if (doc.documentElement.scrollWidth > iframe.clientWidth) return 'FAIL legacy horizontal overflow';
   $('#enter-village').click();
   window.smokeStep=1;
   return 'PENDING closing';
 }
 if ($('#map-tag').hidden) return 'PENDING world: ' + $('#world-status').textContent;
 const map=$('#village');
 if (window.smokeStep===1) {
   if (d.open || localStorage.getItem('dws-dashboard-seen-v1')!=='1') return 'FAIL popup persistence';
   if ($('#territory').textContent!=='1개' || $('#population').textContent!=='0명') return 'FAIL world data';
   if (document.documentElement.scrollWidth>innerWidth) return 'FAIL root horizontal overflow';
   if (map.height<300) return 'FAIL canvas height';
   window.initialMap=map.toDataURL();
   $('#zoom-in').click();
   window.smokeStep=2;
   return 'PENDING zoom';
 }
 if (window.smokeStep===2) {
   if (map.toDataURL()===window.initialMap) return 'PENDING zoom draw';
   $('#open-dashboard').click();
   if (!d.open) return 'FAIL modal reopen';
   iframe.contentDocument.querySelector('#usernameInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   if (d.open) return 'FAIL escape';
   $('#zoom-out').click();
   window.smokeStep=3;
   return 'PENDING final draw';
 }
 return 'PASS 390×844 first popup, legacy search, modal reopen/Escape, storage, canvas and zoom';
})()
