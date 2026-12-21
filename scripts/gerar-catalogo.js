// Gera lib/catalog.json a partir do index.html (rode sempre que mudar produtos ou preços).
// Uso: npm install && npm run catalogo
const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8").replace(/<script src="https:[^>]*><\/script>/g, "");
const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://x.test/" });
setTimeout(() => {
  const out = dom.window.eval(`(()=>{const o={};PRODUTOS.forEach(p=>{o[id(p)]={nome:p[0],marca:p[1],cheio:Math.round(p[3]*100),avista:Math.round(p[6]*100),tamanhos:p[4].split(" ")}});return JSON.stringify(o,null,1)})()`);
  fs.writeFileSync(path.join(__dirname, "..", "lib", "catalog.json"), out);
  console.log("lib/catalog.json atualizado:", Object.keys(JSON.parse(out)).length, "produtos");
  process.exit(0);
}, 500);
