import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
import {readFileSync} from 'node:fs';
test('mock facilitator verifies, fulfills and settles paid request',async()=>{
 const input={files:[{name:'tone',wav:readFileSync(new URL('./examples/synthetic-tone.wav',import.meta.url)).toString('base64')}]},url='https://example.com/v1/deliver';
 const request=()=>new Request(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});
 const challenge=await worker.fetch(request());assert.equal(challenge.status,402);const q=await challenge.json();
 const calls=[],original=globalThis.fetch;
 globalThis.fetch=async(u)=>{const path=String(u);calls.push(path.split('/').at(-1));
 if(path.endsWith('/supported'))return Response.json({kinds:[{x402Version:2,scheme:'exact',network:'eip155:8453',extra:{name:'USD Coin',version:'2'}}],extensions:[],signers:{}});
 if(path.endsWith('/verify'))return Response.json({isValid:true,payer:'0x1111111111111111111111111111111111111111'});
 if(path.endsWith('/settle'))return Response.json({success:true,transaction:'0x'+'ab'.repeat(32),network:'eip155:8453',payer:'0x1111111111111111111111111111111111111111'});
 throw Error('Unexpected network request')};
 try{
 const payload={x402Version:2,resource:q.resource,accepted:q.accepts[0],payload:{signature:'0x'+'11'.repeat(65),authorization:{from:'0x1111111111111111111111111111111111111111',to:q.accepts[0].payTo,value:q.accepts[0].amount,validAfter:'0',validBefore:String(Math.floor(Date.now()/1000)+300),nonce:'0x'+'22'.repeat(32)}}};
 const req=request();req.headers.set('payment-signature',Buffer.from(JSON.stringify(payload)).toString('base64'));
 const r=await worker.fetch(req);assert.equal(r.status,200);const body=await r.json();assert.ok(body.zipBase64);assert.deepEqual(calls.filter(x=>x==='verify'||x==='settle'),['verify','settle']);
 }finally{globalThis.fetch=original}
});
