// Keep this bridge independent of cached Arcade modules. An older TV can use
// the same challenge proof to receive its own scoped device credential.
const challenge=new URLSearchParams(location.hash.replace(/^#/, '')).get('challenge');
const portal=new URL('https://jon-apps-index.vercel.app/devices');
const link=document.getElementById('portal'),status=document.getElementById('status');
if (location.hash === '#copy-saves-v1' && window.opener && window.top === window.self) {
 // Old service workers always fetch this exact route online, even while
 // serving an earlier game snapshot from cache. Never forward pairing data.
 await import('./transfer.mjs');
} else if(/^[a-f0-9]{64}$/.test(challenge||'')){
 portal.searchParams.set('challenge',challenge);portal.searchParams.set('name','Arcade device');
 link.href=portal.href;link.textContent='Continue to family login';
 status.textContent='Opening your family login. Approve this device, then return to Arcade and select Finish connection if it is shown.';
 location.replace(portal.href);
}else{
 link.href=portal.href;
 status.textContent='This connection code is missing or invalid. Start a fresh connection in Arcade, then scan the new code.';
}
