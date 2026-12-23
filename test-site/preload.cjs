// Points the Stripe client at the simulated Stripe and keeps emails for /test-inbox.
const R=require('module').createRequire(__dirname+'/../apps/api/dist/');const p=R.resolve('stripe');const S=R('stripe');
const W=function(k,o){return new S(k,{...o,host:'localhost',port:12800,protocol:'http'})};Object.assign(W,S);W.default=W;W.Stripe=W;W.errors=S.errors;require.cache[p].exports=W;

// Resend stand-in: checks each request the way Resend does, keeps it for the test, or refuses everything
const real=globalThis.fetch;const box=[];let down=false;
globalThis.fetch=async(url,o={})=>{if(!String(url).startsWith('https://api.resend.com'))return real(url,o);if(down)return new Response('{"message":"down"}',{status:500});const m=JSON.parse(o.body);const why=o.method!=='POST'||String(url)!=='https://api.resend.com/emails'?'route':o.headers.Authorization!=='Bearer re_test'?'key':!/^([^<>]+ )?<?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(m.from)?'from':!/^\S+@\S+$/.test(m.to)?'to':!m.subject||/[\r\n]/.test(m.subject)?'subject':!m.html?'html':0;if(why)return new Response(JSON.stringify({message:'invalid '+why}),{status:422});box.push(m);return new Response('{"id":"x"}',{status:200})};
require('http').createServer((q,r)=>{if(q.url==='/down')down=true;if(q.url==='/up')down=false;r.end(JSON.stringify(box))}).listen(12895);
