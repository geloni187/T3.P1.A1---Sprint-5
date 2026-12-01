
const dns = require('node:dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('node:path');
const { criarHealthCheck } = require('./health');
const chatRoutes = require('./routes/chatRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', criarHealthCheck(mongoose.connection));

app.use('/api/chat', chatRoutes);
app.use('/api/auth', authRoutes);

app.use('/api', (req, res) => res.status(404).json({ erro: 'Rota não encontrada.' }));

app.use(express.static(path.join(__dirname, 'public')));

app.get('/chat', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ erro: 'O limite é de 5MB por imagem.' });

    if (err.name === 'MulterError' || err.message === 'Formato inválido! Apenas imagens são permitidas.') return res.status(400).json({ erro: 'Upload inválido.' });

    if (err.type === 'entity.parse.failed') return res.status(400).json({ erro: 'JSON inválido.' });

    return res.status(500).json({ erro: 'Erro interno no servidor.' });
});

if (require.main === module) {
    if (process.env.MONGO_URI) {
        mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 30000 })
            .then(() => console.log('MongoDB conectado.'))
            .catch(() => console.error('Não foi possível conectar ao MongoDB. Confira MONGO_URI e reinicie.'));
    } else console.warn('MONGO_URI não configurada. Health Check ficará offline.');

    const porta = process.env.PORT || 3000;

    app.listen(porta, () => console.log(`Servidor: http://localhost:${porta}`));
}

module.exports = app;
