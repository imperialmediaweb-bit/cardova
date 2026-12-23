// Public front of the test site: the app, plus a test inbox and a simulated Stripe page.
const http=require('http');const F='http://localhost:12800',M='http://localhost:12895';
const e=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const page=(t,b)=>`<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><meta name=robots content=noindex><title>${t}</title><style>body{font:16px system-ui;max-width:760px;margin:30px auto;padding:0 16px}button,.b{padding:10px 18px;margin:4px;font:inherit;cursor:pointer}article{border:1px solid #ccc;border-radius:8px;padding:12px;margin:12px 0}</style><h1>${t}</h1>${b}`;
const money=c=>'$'+(c/100).toFixed(2);
const dump=async()=>(await fetch(F+'/dump')).json();
const go=(r,location)=>{r.writeHead(303,{location});r.end()};

/** Simulated Stripe checkout: price, promotion code and one payment per session. */
async function checkout(q,r,u,id,html){
  const db=await dump(),s=db.sess[id];
  if(!s)return html(page('Payment not found','<p>This test payment does not exist.</p><p><a href="/billing">Back to Billing</a></p>'),404);
  if(q.method==='POST'){
    const x=await(await fetch(`${F}/pay/${id}?code=${encodeURIComponent(u.searchParams.get('code')||'')}`)).json();
    return go(r,x.status==='expired'?u.pathname:x.url);
  }
  if(s.status==='complete')return html(page('Already paid',`<p>This checkout was paid and cannot be paid again.</p><p><a class=b href="${e(s.success_url)}">Continue</a></p>`));
  if(s.status==='expired')return html(page('Checkout closed','<p>Another checkout was opened after this one.</p><p><a href="/billing">Back to Billing</a></p>'));
  const li=Object.values(s.line_items)[0].price_data,full=+li.unit_amount,code=(u.searchParams.get('code')||'').trim();
  let promo=null,note='';
  if(code){const x=await fetch(F+'/promo/'+encodeURIComponent(code));if(x.ok)promo=await x.json();else note='<p role=alert style="color:#b00">This code is not valid.</p>'}
  const c=promo?.coupon,off=c?(c.percent_off?Math.round(full*c.percent_off/100):c.amount_off):0,due=Math.max(0,full-off);
  if(promo)note=`<p>Code <b>${e(promo.code)}</b>: -${money(full-due)} (${c.duration==='once'?'first payment only':c.duration==='forever'?'every payment':'first '+c.duration_in_months+' months'})</p>`;
  html(page('Simulated Stripe checkout',`<p>No real money and no card needed.</p><p>${e(db.products[li.product]?.name||li.product)}: <b>${money(full)}</b> / ${e(li.recurring.interval)}</p>
<form method=get><label>Promotion code <input name=code value="${e(code)}" style="font:inherit;padding:8px"></label><button>Apply</button></form>${note}
<p>To pay today: <b>${money(due)}</b></p>
<form method=post action="?code=${promo?encodeURIComponent(promo.code):''}" onsubmit="const b=this.querySelector('button');if(b.disabled)return false;b.disabled=true;b.textContent='Paying…'"><button>Pay (test)</button> <a class=b href="${e(s.cancel_url)}">Cancel</a></form>`));
}

/** Simulated Stripe portal: every running subscription, each with its own buttons. */
async function billing(q,r,u,html){
  if(q.method==='POST'){
    const a=u.searchParams.get('do'),id=u.searchParams.get('s');
    if(['renew','fail','end'].includes(a)&&/^\w+$/.test(id))await fetch(`${F}/${a}/${id}`);
    return go(r,'/test-billing');
  }
  const db=await dump(),live=Object.values(db.subs).filter(s=>s.status!=='canceled').reverse();
  const row=s=>{const x=s.items.data[0].price,c=db.customers[s.customer]||{};
    return `<article><b>${e(c.email||s.customer)}</b> &middot; ${money(x.unit_amount)} / ${x.recurring.interval} &middot; ${s.status}<br>Paid until ${new Date(s.current_period_end*1000).toISOString().slice(0,10)}${s.cancel_at_period_end?', then ends':''}${s.discount?` &middot; code ${e(s.discount.code)}`:''}${c.credit?` &middot; credit ${money(c.credit)}`:''}<br>${[['renew',s.status==='past_due'?'Pay overdue invoice (Renew)':'Renew'],['fail','Payment fails'],['end','Subscription ends']].map(([a,t])=>`<form method=post style="display:inline" action="/test-billing?do=${a}&s=${s.id}" onsubmit="this.querySelector('button').disabled=true"><button>${t}</button></form>`).join('')}</article>`};
  html(page('Simulated Stripe billing','<p>Stands in for the Stripe customer portal. Use the buttons to make Stripe events happen.</p>'+(live.map(row).join('')||'<p>No subscriptions yet.</p>')+'<p><a href="/billing">Back to Billing</a></p>'));
}

http.createServer(async(q,r)=>{const u=new URL(q.url,'http://x'),p=u.pathname;const html=(b,s=200)=>{r.writeHead(s,{'content-type':'text/html; charset=utf-8','x-robots-tag':'noindex','cache-control':'no-store'});r.end(b)};
 try{
 if(p==='/robots.txt'){r.writeHead(200,{'content-type':'text/plain'});return r.end('User-agent: *\nDisallow: /\n')}
 if(p==='/test-inbox'){const l=(await(await fetch(M)).json()).reverse();return html(page('Test inbox','<p>Every email the test site sent, newest first. Reload to refresh.</p>'+(l.length?'':'<p>No emails yet.</p>')+l.map(m=>`<article><b>${e(m.subject)}</b><br>To: ${e(m.to)}<br>${[...m.html.matchAll(/href="([^"]+)"[^>]*>([^<]*)/g)].map(a=>`<p><a href="${a[1]}">${a[2].trim()||'link'}</a></p>`).join('')}<details><summary>Show email</summary><iframe sandbox style="width:100%;height:560px;border:0" srcdoc="${e(m.html)}"></iframe></details></article>`).join('')))}
 if(p.startsWith('/test-pay/'))return await checkout(q,r,u,p.slice(10),html);
 if(p==='/test-billing')return await billing(q,r,u,html);
 }catch(x){return html(page('Test tool error',e(x.message)),500)}
 const o=http.request({host:'localhost',port:4500,path:q.url,method:q.method,headers:q.headers},a=>{r.writeHead(a.statusCode,{...a.headers,'x-robots-tag':'noindex'});a.pipe(r)});o.on('error',()=>{r.writeHead(502);r.end()});q.pipe(o)}).listen(process.env.FRONT_PORT);
