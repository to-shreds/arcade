import {readConfig,keyAuthorization} from './r2-library.mjs';
import {DEFAULT_PRIVATE_ENDPOINT,pairingChallenge,pairPost} from './storage-pairing.mjs';
const $=id=>document.getElementById(id),challenge=pairingChallenge(location.hash),current=readConfig(),saved=current?.endpoint===DEFAULT_PRIVATE_ENDPOINT?current.token:null;
if(challenge){$('code').textContent='TV pairing code: '+challenge.slice(0,8).toUpperCase();$('keyLabel').hidden=Boolean(saved);$('key').required=!saved;}
else{$('approve').hidden=true;$('status').textContent='Invalid or missing TV pairing code. Open a new pairing QR on the TV.';}
$('approve').addEventListener('submit',async event=>{
 event.preventDefault();if(!challenge)return;$('confirm').disabled=true;$('status').textContent='Approving…';
 try{const token=saved||$('key').value;if(!token)throw Error('Enter the read-only key.');await pairPost('pair-approve',{challenge},{authorization:keyAuthorization(token)});$('key').value='';$('approve').hidden=true;$('status').textContent='Approved. On the TV, select Finish connection. Future visits connect automatically.';}
 catch(error){$('key').value='';$('status').textContent=error.message;$('confirm').disabled=false;}
});
