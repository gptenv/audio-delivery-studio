import {zipSync,strToU8} from 'fflate';
const ascii=(v,o,n)=>String.fromCharCode(...new Uint8Array(v.buffer,v.byteOffset+o,n));
export function from64(s){if(typeof s!=='string'||s.length>72000000)throw Error('Invalid WAV payload');return Uint8Array.from(atob(s),c=>c.charCodeAt(0))}
export function to64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s)}
export function wav(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<44||bytes.length>52428800)throw Error('WAV must be between 44 bytes and 50 MiB');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 if(ascii(bytes,0,4)!=='RIFF'||ascii(bytes,8,4)!=='WAVE')throw Error('Expected RIFF WAVE');
 const end=v.getUint32(4,true)+8;if(end>bytes.length||end<12)throw Error('Truncated RIFF');
 let fmt,data;
 for(let p=12;p+8<=end;){const tag=ascii(bytes,p,4),n=v.getUint32(p+4,true),start=p+8;if(start+n>end)throw Error('Truncated WAV chunk');
 if(tag==='fmt '){if(n<16)throw Error('Invalid format chunk');fmt={format:v.getUint16(start,true),channels:v.getUint16(start+2,true),rate:v.getUint32(start+4,true),byteRate:v.getUint32(start+8,true),align:v.getUint16(start+12,true),bits:v.getUint16(start+14,true)}}
 if(tag==='data'){if(data)throw Error('Multiple data chunks unsupported');data={start,size:n}}
 p=start+n+(n%2);
 }
 if(!fmt||!data||fmt.format!==1||![1,2].includes(fmt.channels)||![16,24,32].includes(fmt.bits)||fmt.rate<8000||fmt.rate>192000||fmt.align!==fmt.channels*fmt.bits/8||fmt.byteRate!==fmt.rate*fmt.align||data.size%fmt.align)throw Error('Use mono or stereo integer PCM 16, 24 or 32-bit WAV');
 return {...fmt,offset:data.start,frames:data.size/fmt.align,bytes};
}
const db=x=>x>0?Math.round(2000*Math.log10(x))/100:null;
function sample(v,p,bits){if(bits===16)return v.getInt16(p,true)/32768;if(bits===32)return v.getInt32(p,true)/2147483648;let n=v.getUint8(p)|(v.getUint8(p+1)<<8)|(v.getUint8(p+2)<<16);if(n&0x800000)n-=0x1000000;return n/8388608}
export function analyze(w,{silenceDb=-45,minSilenceMs=500}={}){
 if(!Number.isFinite(silenceDb)||silenceDb< -100||silenceDb>0||!Number.isFinite(minSilenceMs)||minSilenceMs<20||minSilenceMs>60000)throw Error('Invalid silence settings');
 const v=new DataView(w.bytes.buffer,w.bytes.byteOffset,w.bytes.byteLength),block=Math.max(1,Math.round(w.rate*.02)),threshold=10**(silenceDb/20);
 let sum=0,peak=0,clipped=0,run=null;const silences=[],peaks=Array(w.channels).fill(0);
 for(let start=0;start<w.frames;start+=block){let energy=0,count=0;
 for(let f=start;f<Math.min(w.frames,start+block);f++)for(let c=0;c<w.channels;c++){
 const a=sample(v,w.offset+f*w.align+c*w.bits/8,w.bits),abs=Math.abs(a);sum+=a*a;energy+=a*a;count++;peak=Math.max(peak,abs);peaks[c]=Math.max(peaks[c],abs);if(abs>=1-1/(2**(w.bits-1)))clipped++;
 }
 const silent=count>0&&Math.sqrt(energy/count)<threshold;
 if(silent&&run===null)run=start;
 if(!silent&&run!==null){if((start-run)*1000/w.rate>=minSilenceMs)silences.push({start:run/w.rate,end:start/w.rate});run=null}
 }
 if(run!==null&&(w.frames-run)*1000/w.rate>=minSilenceMs)silences.push({start:run/w.rate,end:w.frames/w.rate});
 return {rate:w.rate,channels:w.channels,bits:w.bits,duration:w.frames/w.rate,peakDb:db(peak),rmsDb:db(Math.sqrt(sum/Math.max(1,w.frames*w.channels))),channelPeakDb:peaks.map(db),clippedSamples:clipped,silences,measurement:'Sample peak and unweighted RMS, not LUFS or true peak'};
}
export function slice(w,start,end){
 const a=Math.round(start*w.rate),b=Math.round(end*w.rate);if(!Number.isFinite(start)||!Number.isFinite(end)||a<0||b>w.frames||b<=a)throw Error('Invalid clip range');
 const data=w.bytes.subarray(w.offset+a*w.align,w.offset+b*w.align),pad=data.length%2,out=new Uint8Array(44+data.length+pad),v=new DataView(out.buffer);
 const put=(o,s)=>{for(let i=0;i<s.length;i++)out[o+i]=s.charCodeAt(i)};
 put(0,'RIFF');v.setUint32(4,36+data.length+pad,true);put(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,w.channels,true);v.setUint32(24,w.rate,true);v.setUint32(28,w.byteRate,true);v.setUint16(32,w.align,true);v.setUint16(34,w.bits,true);put(36,'data');v.setUint32(40,data.length,true);out.set(data,44);return out;
}
export function deliver(files,options={}){
 const limit=options.limit??1;if(!Array.isArray(files)||!files.length||files.length>limit)throw Error('File limit exceeded');
 const output={},reports=[],names=new Set();let total=0;
 for(const f of files){const name=String(f.name??'');if(!/^[a-zA-Z0-9_-]{1,60}$/.test(name)||names.has(name))throw Error('Invalid or duplicate file name');names.add(name);
 const bytes=f.bytes instanceof Uint8Array?f.bytes:from64(f.wav);total+=bytes.length;if(total>(options.maxBytes??52428800))throw Error('Audio batch exceeds size limit');
 const w=wav(bytes),report=analyze(w,options),marks=f.marks??[];
 if(!Array.isArray(marks)||marks.length>100||marks.some(x=>!Number.isFinite(x)||x<=0||x>=report.duration))throw Error('Invalid split marks');
 const points=[0,...[...new Set(marks)].sort((a,b)=>a-b),report.duration],ranges=[];
 for(let i=1;i<points.length;i++){const start=points[i-1],end=points[i];const path=name+'/clip_'+String(i).padStart(3,'0')+'.wav';output[path]=slice(w,start,end);ranges.push({path,start,end})}
 output[name+'/labels.txt']=strToU8(ranges.map(r=>r.start+'\t'+r.end+'\t'+r.path).join('\n'));
 reports.push({name,...report,ranges});
 }
 output['report.json']=strToU8(JSON.stringify(reports,null,2));return {reports,zip:zipSync(output,{level:1})};
}
