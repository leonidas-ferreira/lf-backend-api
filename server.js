require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Permite que o frontend comunique com esta API
app.use(cors());
// Middleware para entender JSON
app.use(express.json());

// === IMPORTAR AS NOSSAS ROTAS ===
const contatoRoutes = require('./routes/contatoRoutes');

// === USAR AS ROTAS ===
app.use('/api/contato', contatoRoutes);

// Rota de teste inicial
app.get('/', (req, res) => {
    res.json({ mensagem: "API da LF Software & Infra a funcionar com sucesso! 🚀" });
});

const MONGO_URI = process.env.MONGO_URI;

mongoose.connect(MONGO_URI)
    .then(() => {
        console.log("Conectado ao MongoDB com sucesso!");
        app.listen(PORT, () => {
            console.log(`Servidor a correr na porta ${PORT}`);
        });
    })
    .catch((error) => {
        console.error("Erro ao conectar ao MongoDB:", error);
    });