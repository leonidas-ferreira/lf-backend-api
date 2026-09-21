const express = require('express');
const router = express.Router();
const contatoController = require('../controllers/contatoController');

// Definir que quando houver um POST nesta rota, chama a função do controlador
router.post('/', contatoController.criarContato);

module.exports = router;