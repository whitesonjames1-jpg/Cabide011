const assert=require('node:assert/strict'), fs=require('node:fs'), path=require('node:path'), {execFileSync}=require('node:child_process');
const root=path.join(__dirname,'..'), files=['tenis','camisetas','jaquetas','calcas','conjuntos'];
execFileSync(process.execPath,[path.join(root,'scripts/gerar-seo.js')]);
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
assert.equal((sitemap.match(/<loc>/g)||[]).length,6);
for(const slug of files){
 const page=fs.readFileSync(path.join(root,slug,'index.html'),'utf8');
 assert.ok(sitemap.includes('https://cabide011.vercel.app/'+slug+'/'));
 assert.ok(page.includes('rel="canonical" href="https://cabide011.vercel.app/'+slug+'/"'));
 assert.equal((page.match(/<h1>/g)||[]).length,1);
 assert.ok(page.includes('class="seo-card"'));
 assert.ok(page.includes('/?produto=')&&page.includes('Escolher tamanho na loja'));
 assert.ok(!page.includes('admin.html'));
}
assert.ok(!sitemap.includes('/admin')&&!sitemap.includes('#'));
assert.ok(fs.readFileSync(path.join(root,'robots.txt'),'utf8').includes('Sitemap: https://cabide011.vercel.app/sitemap.xml'));
console.log('SEO: páginas, canonical, catálogo e sitemap verificados.');
// Teste de integração local: entrada SEO abre o produto certo sem tocar no gateway.
const {JSDOM,VirtualConsole}=require('jsdom');
const category=new JSDOM(fs.readFileSync(path.join(root,'tenis','index.html'),'utf8'));
const first=category.window.document.querySelector('.seo-card');
const product=first.querySelector('h2').textContent,target=first.querySelector('.seo-buy').getAttribute('href');
category.window.close();
const source=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<script src="\/([^"]+)" defer><\/script>/g,(_,f)=>'<script>'+fs.readFileSync(path.join(root,f),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>');
const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));
const dom=new JSDOM(source,{url:'https://cabide011.vercel.app'+target,runScripts:'dangerously',virtualConsole:vc,beforeParse(w){
  w.scrollTo=()=>{};w.fetch=async()=>({json:async()=>({enabled:false,test:true})});
  w.matchMedia=()=>({matches:false,addListener(){},removeListener(){},addEventListener(){},removeEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=()=>{};
  w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')};
  w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')};
}});
const test=require('node:test');
test('Entrada de pesquisa e carrinho preservado',async()=>{
 const w=dom.window,d=w.document;
 try{
  await new Promise(r=>setTimeout(r,100));
  assert.ok(d.querySelector('#productDialog').hasAttribute('open'),JSON.stringify(errors));
  assert.ok(d.querySelector('#productDetails').textContent.includes(product));
  d.querySelector('#quickAdd').click();assert.match(d.querySelector('#abrir').textContent,/1/);
  const link=d.querySelector('.desktop-nav a[data-seo-category="camisas"]');link.dispatchEvent(new w.MouseEvent('click',{bubbles:true,cancelable:true,button:0}));
  assert.equal(w.location.hash,'#camisas');assert.match(d.querySelector('#abrir').textContent,/1/);
  d.querySelector('#abrir').click();assert.equal(w.location.hash,'#carrinho');
  await new Promise(r=>setTimeout(r,50));assert.ok(d.querySelector('#itens').textContent.includes(product));
  assert.deepEqual(errors,[]);
 }finally{dom.window.close();}
});
