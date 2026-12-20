import test from 'node:test';
import assert from 'node:assert/strict';
import {unzipSync,strFromU8} from 'fflate';
import {wav,analyze,slice,deliver,to64} from './core.mjs';
import worker from './worker.mjs';
function sample(){const n=16000,b=new Uint8Array(44+n*2),v=new DataView(b.buffer);const put=(o,s)=>{for(let i=0;i<s.length;i++)b[o+i]=s.charCodeAt(i)};put(0,'RIFF');v.setUint32(4,36+n*2,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,8000,true);v.setUint32(28,16000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);put(36,'data');v.setUint32(40,n*2,true);for(let i=4000;i<12000;i++)v.setInt16(44+i*2,8000,true);return b}
test('analyze and preserve PCM clip samples',()=>{const w=wav(sample()),r=analyze(w);assert.equal(r.duration,2);assert.equal(r.silences.length,2);assert.ok(r.peakDb<0);assert.equal(wav(slice(w,.5,1.5)).frames,8000)});
test('delivery contains clips and labels',()=>{const r=deliver([{name:'take',bytes:sample(),marks:[1]}]);const z=unzipSync(r.zip);assert.equal(wav(z['take/clip_001.wav']).frames,8000);assert.match(strFromU8(z['take/labels.txt']),/clip_002/);assert.throws(()=>deliver([{name:'take',bytes:sample(),marks:[3]}]))});
test('MCP and payment boundaries',async()=>{const post=(p,b)=>worker.fetch(new Request('https://example.com'+p,{method:'POST',body:JSON.stringify(b)}));const f={name:'take',wav:to64(sample()),marks:[1]};const m=await (await post('/mcp',{jsonrpc:'2.0',id:1,method:'tools/list'})).json();assert.equal(m.result.tools.length,3);assert.equal((await post('/v1/preview',{files:[f]})).status,200);assert.equal((await post('/v1/deliver',{files:[f]})).status,402);assert.equal((await post('/v1/checkout',{files:[f]})).status,503)});
