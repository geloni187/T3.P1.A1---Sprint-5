const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const raiz = path.join(__dirname, '..');
const ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');
test('JavaScript do servidor e navegador possui sintaxe válida', () => {
    const files = ['server.js','health.js','index.js','public/config.js', ...['models','routes','controllers','middlewares'].flatMap(d => fs.readdirSync(path.join(raiz,d)).filter(f => f.endsWith('.js')).map(f => d+'/'+f))];
    for(const file of files) assert.doesNotThrow(() => new vm.Script(ler(file), {filename:file}));
    for(const match of ler('public/index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)) assert.doesNotThrow(() => new vm.Script(match[1]));
});
test('Health Check registrado antes das rotas protegidas e sem JWT', () => {
    const s=ler('server.js'); assert.match(s,/app\.get\('\/api\/health', criarHealthCheck\(mongoose\.connection\)\)/); assert.ok(s.indexOf("app.get('/api/health'")<s.indexOf("app.use('/api/chat'"));
    const r=ler('routes/chatRoutes.js'); assert.ok(r.indexOf('router.use(autenticarToken)') < r.indexOf("router.post('/'"));
});
test('Interface tem um único indicador, chat oculto e botão de limpar', () => {
    const h=ler('public/index.html'); assert.equal((h.match(/id="serverDot"/g)||[]).length,1); assert.match(h,/id="chatPrincipal" style="display: none;"/); assert.match(h,/onclick="limparHistorico\(\)"/); assert.match(h,/fetch\(API_BASE \+ '\/api\/health'/);
});
test('Variáveis lidas pelo código estão documentadas no exemplo', () => {
    const files=['server.js','index.js','controllers/chatController.js','controllers/authController.js','middlewares/authMiddleware.js'];
    for(const file of files) for(const m of ler(file).matchAll(/process\.env\.([A-Z_]+)/g)) assert.match(ler('.env.example'), new RegExp('^'+m[1]+'=', 'm'));
});
