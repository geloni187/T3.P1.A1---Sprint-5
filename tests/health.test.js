const { test } = require('node:test');
const assert = require('node:assert/strict');
const { criarHealthCheck } = require('../health');
async function executar(connection, timeout = 50) {
    const res = { headers: {}, set(k,v) { this.headers[k]=v; return this; }, status(code) { this.code=code; return this; }, json(body) { this.body=body; return this; } };
    await criarHealthCheck(connection, timeout)({}, res);
    assert.ok(Number.isFinite(Date.parse(res.body.timestamp)));
    assert.equal(res.headers['Cache-Control'], 'no-store');
    return res;
}
function banco(command) { return { readyState: 1, db: { admin: () => ({ command }) } }; }
test('200 somente após ping MongoDB bem-sucedido (simulado)', async () => {
    const res = await executar(banco(async cmd => { assert.deepEqual(cmd, { ping: 1 }); return { ok: 1 }; }));
    assert.equal(res.code, 200); assert.equal(res.body.status, 'ok'); assert.equal(res.body.bancoDeDados, 'conectado');
});
test('503 com MongoDB desconectado', async () => {
    const res = await executar({ readyState: 0 }); assert.equal(res.code, 503); assert.equal(res.body.bancoDeDados, 'desconectado');
});
test('503 se o ping falhar, sem revelar detalhes internos', async () => {
    const res = await executar(banco(async () => { throw new Error('detalhe interno'); }));
    assert.equal(res.code, 503); assert.equal(res.body.status, 'erro'); assert.ok(!JSON.stringify(res.body).includes('detalhe interno'));
});
test('503 se o ping demorar além do limite', async () => {
    const res = await executar(banco(() => new Promise(() => {})), 10); assert.equal(res.code, 503);
});
