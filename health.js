// Health check público: confirma que o MongoDB responde a um ping real.
function criarHealthCheck(connection, timeoutMs = 3000) {
    return async (req, res) => {
        res.set('Cache-Control', 'no-store');
        let timer;
        try {
            if (connection.readyState !== 1 || !connection.db) throw new Error('Banco desconectado');
            await Promise.race([
                connection.db.admin().command({ ping: 1 }, { timeoutMS: timeoutMs }),
                new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Timeout')), timeoutMs); })
            ]);
            return res.status(200).json({ status: 'ok', bancoDeDados: 'conectado', timestamp: new Date().toISOString() });
        } catch {
            return res.status(503).json({ status: 'erro', bancoDeDados: 'desconectado', timestamp: new Date().toISOString() });
        } finally { clearTimeout(timer); }
    };
}
module.exports = { criarHealthCheck };
