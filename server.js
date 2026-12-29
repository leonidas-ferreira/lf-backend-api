require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// === IMPORTAR AS NOSSAS ROTAS ===
const contatoRoutes = require('./routes/contatoRoutes');
const syncRoutes = require('./routes/syncRoutes');

// === USAR AS ROTAS ===
app.use('/api/contato', contatoRoutes);
app.use('/', syncRoutes);

app.get('/', (req, res) => {
    res.json({ mensagem: "API da LF Software & Infra a funcionar com sucesso! 🚀" });
});

const MONGO_URI = process.env.MONGO_URI;

mongoose.connect(MONGO_URI)
    .then(async () => {
        console.log("Conectado ao MongoDB com sucesso!");

        // Índices únicos para idempotência e upsert (idempotente no startup)
        const db = mongoose.connection.db;
        await Promise.all([
            db.collection('sync_eventos_processados').createIndex({ event_id: 1 }, { unique: true }),
            db.collection('pdv_configs').createIndex({ uuid: 1 }, { unique: true }),
            db.collection('pdv_produtos').createIndex({ uuid: 1 }, { unique: true }),
            db.collection('pdv_caixas').createIndex({ uuid: 1 }, { unique: true }),
            db.collection('pdv_caixa_movimentos').createIndex({ uuid: 1 }, { unique: true }),
            db.collection('pdv_pedidos').createIndex({ uuid: 1 }, { unique: true })
        ]);

        app.listen(PORT, () => {
            console.log(`Servidor a correr na porta ${PORT}`);
        });
    })
    .catch((error) => {
        console.error("Erro ao conectar ao MongoDB:", error);
    });