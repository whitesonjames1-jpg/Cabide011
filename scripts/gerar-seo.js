// Gera páginas estáticas de categorias a partir do mesmo catálogo exibido na loja.
// Execute npm run seo após alterar o catálogo; não modifica preços ou checkout.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const origin = 'https://cabide011.vercel.app';
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function section(start, end) {
  const a = html.indexOf(start), b = html.indexOf(end, a + start.length);
  if (a < 0 || b < 0) throw new Error('Formato do catálogo alterado: ' + start);
  return html.slice(a, b);
}
// Apenas as declarações de catálogo, sem DOM, requisições ou lógica de pagamento.
const products = vm.runInNewContext(section('const PRODUTOS=[', 'const FOTO_CAT=') +
  section('const IMG=', '// Promoções. Os preços') + '\nPRODUTOS;', Object.create(null), {timeout:2000, contextCodeGeneration:{strings:false,wasm:false}});
// A loja usa índices no checkout: não anuncie produtos que divergem do catálogo de pagamento.
const backend = require('../lib/assistente-catalogo.json');
if(products.length!==backend.length||products.some((p,i)=>{
  const b=backend[i];return !b||b.id!==i||b.nome!==p[0]||b.marca!==p[1]||b.categoria!==p[2]||b.pix!==Math.round(p[6]*100)||b.cheio!==Math.round(p[3]*100)||b.esgotado!==!p[5]||b.tamanhos.join(' ')!==p[4];
}))throw new Error('Catálogo da página e checkout divergentes. Atualize os dois antes de gerar SEO.');
const categories = [
  {key:'tenis',slug:'tenis',label:'Tênis e chinelos',title:'Tênis e chinelos para o seu estilo',desc:'Compare modelos de tênis casuais e esportivos, cores e numerações do catálogo Cabide 011.'},
  {key:'camisas',slug:'camisetas',label:'Camisas',title:'Camisetas e camisas',desc:'Explore camisetas básicas, esportivas e estampadas, com opções de cores e tamanhos no catálogo.'},
  {key:'bones',slug:'bones',label:'Bonés',title:'Bonés e acessórios',desc:'Conheça modelos de bonés em diferentes marcas e cores para completar o visual.'},
  {key:'jaquetas',slug:'jaquetas',label:'Jaquetas',title:'Jaquetas, blusas e moletons',desc:'Veja modelos de jaquetas, blusões e moletons para combinar com seu guarda-roupa.'},
  {key:'calcas',slug:'calcas',label:'Calças',title:'Calças e jeans',desc:'Compare opções de calças e seus tamanhos no catálogo Cabide 011.'},
  {key:'conjuntos',slug:'conjuntos',label:'Conjuntos',title:'Conjuntos e agasalhos',desc:'Explore conjuntos esportivos e agasalhos para adultos e crianças, com diversos tamanhos.'},
];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url = c => origin + '/' + c.slug + '/';
const money = n => n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const link = (p,c) => '/?'+new URLSearchParams({produto:p[0],marca:p[1]})+'#'+c.key;
const usablePhoto = s => typeof s === 'string' && (/^https:\/\//.test(s)||/^data:image\/(webp|png|jpeg);base64,/.test(s));
const active = categories.map(c=>({...c,items:products.filter(p=>p[2]===c.label&&usablePhoto(p[5])&&Number.isFinite(p[6])&&Number.isFinite(p[3]))})).filter(c=>c.items.length);
if(!active.length) throw new Error('Nenhuma categoria com produtos fotografados.');
for (const c of categories.filter(c=>!active.some(a=>a.slug===c.slug))) {
  const old=path.join(root,c.slug,'index.html');
  if(fs.existsSync(old)) fs.rmSync(old);
  console.log('Categoria sem produtos fotografados (fora do sitemap):',c.slug);
}
const nav = c => active.map(p=>'<a href="/'+p.slug+'/"'+(p.slug===c.slug?' aria-current="page"':'')+'>'+esc(p.title)+'</a>').join('');
for(const c of active){
  const cards = c.items.map(p=>'<article class="seo-card"><a class="seo-image" href="'+esc(link(p,c))+'"><img loading="lazy" decoding="async" src="'+esc(p[5])+'" alt="'+esc(p[0])+'"></a><div class="seo-body"><small>'+esc(p[1])+'</small><h2>'+esc(p[0])+'</h2><p class="seo-price">'+esc(money(p[6]))+' <small>no Pix</small></p><p class="seo-size">Tamanhos: '+esc(p[4].split(' ').join(', '))+'</p><a class="seo-buy" href="'+esc(link(p,c))+'">Escolher tamanho na loja</a></div></article>').join('\n');
  const page = '<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(c.title)+' | Cabide 011</title><meta name="description" content="'+esc(c.desc)+'"><link rel="canonical" href="'+url(c)+'"><meta property="og:type" content="website"><meta property="og:title" content="'+esc(c.title)+' | Cabide 011"><meta property="og:description" content="'+esc(c.desc)+'"><meta property="og:url" content="'+url(c)+'"><link rel="stylesheet" href="/seo-catalogo.css"></head><body><header class="seo-header"><a class="seo-logo" href="/">C<span>011</span> CABIDE 011</a><a class="seo-store" href="/">Visitar loja →</a></header><main><nav class="seo-crumb" aria-label="Localização"><a href="/">Início</a> / '+esc(c.title)+'</nav><section class="seo-intro"><p class="seo-kicker">CATÁLOGO • CABIDE 011</p><h1>'+esc(c.title)+'</h1><p>'+esc(c.desc)+'</p><a class="seo-buy" href="/#'+c.key+'">Explorar na loja →</a></section><nav class="seo-nav" aria-label="Categorias">'+nav(c)+'</nav><p class="seo-count">'+c.items.length+' modelos no catálogo • Confira disponibilidade e valores antes de finalizar a compra.</p><section class="seo-grid" aria-label="Modelos">'+cards+'</section></main><footer><a href="/">Cabide 011</a><p>Revenda independente. As marcas citadas pertencem aos seus donos.</p><a href="/#catalogo">Ver catálogo completo</a></footer></body></html>\n';
  const dir=path.join(root,c.slug);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'index.html'),page);
}
const sitemap='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[origin+'/',...active.map(url)].map(u=>'  <url><loc>'+u+'</loc></url>').join('\n')+'\n</urlset>\n';
fs.writeFileSync(path.join(root,'sitemap.xml'),sitemap);
fs.writeFileSync(path.join(root,'robots.txt'),'User-agent: *\nDisallow: /admin.html\nDisallow: /api/\nSitemap: '+origin+'/sitemap.xml\n');
console.log('SEO:',active.map(c=>c.slug+' ('+c.items.length+')').join(', '));
