
require('dotenv').config();

const dns = require('node:dns');

if (!process.env.VERCEL) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
}

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('node:path');

const { criarHealthCheck } = require('./health');
const chatRoutes = require('./routes/chatRoutes');
const authRoutes = require('./routes/authRoutes');

const app = express();

let conexaoMongo = null;

async function conectarMongoDB() {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI não configurada.');
    }

    if (!conexaoMongo) {
        conexaoMongo = mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 30000
        }).finally(() => {
            conexaoMongo = null;
        });
    }

    await conexaoMongo;
    return mongoose.connection;
}

app.use(cors());
app.use(express.json());

app.use('/api', async (req, res, next) => {
    try {
        await conectarMongoDB();
        next();
    } catch (erro) {
        console.error('Erro MongoDB:', erro.name, erro.code);

        if (req.path === '/health') {
            return next();
        }

        return res.status(503).json({
            erro: 'Banco de dados indisponível.'
        });
    }
});

app.get('/api/health', criarHealthCheck(mongoose.connection));

app.use('/api/chat', chatRoutes);
app.use('/api/auth', authRoutes);

app.use('/api', (req, res) => {
    res.status(404).json({
        erro: 'Rota não encontrada.'
    });
});

app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/chat', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            erro: 'O limite é de 5MB por imagem.'
        });
    }

    if (err.name === 'MulterError' ||
        err.message === 'Formato inválido! Apenas imagens são permitidas.') {
        return res.status(400).json({
            erro: 'Upload inválido.'
        });
    }

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            erro: 'JSON inválido.'
        });
    }

    return res.status(500).json({
        erro: 'Erro interno no servidor.'
    });
});

if (require.main === module && !process.env.VERCEL) {
    conectarMongoDB()
        .then(() => console.log('MongoDB conectado.'))
        .catch(() => console.error('Erro ao conectar ao MongoDB.'));

    const porta = process.env.PORT || 3000;

    app.listen(porta, () => {
        console.log(`Servidor: http://localhost:${porta}`);
    });
}

module.exports = app;
