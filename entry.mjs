import worker from './worker.mjs';
import html from './web/index.html';
import javascript from './web/app.bundle';
export default {fetch(req,env,ctx){
 const path=new URL(req.url).pathname;
 if(req.method==='GET'&&path==='/')return new Response(html,{headers:{'content-type':'text/html; charset=utf-8','x-content-type-options':'nosniff'}});
 if(req.method==='GET'&&path==='/app.js')return new Response(javascript,{headers:{'content-type':'text/javascript; charset=utf-8','x-content-type-options':'nosniff'}});
 return worker.fetch(req,env,ctx);
}};
