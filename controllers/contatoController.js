const Contato = require('../models/Contato');

// Função para processar e guardar uma nova mensagem
exports.criarContato = async (req, res) => {
    try {
        // --- O NOSSO ESPIÃO ---
        console.log("🚨 ALERTA: O backend recebeu um pedido do Angular!", req.body);

        // --- ATENÇÃO: ESTA LINHA É FUNDAMENTAL! ---
        const { nome, email, mensagem } = req.body;

        // Validação simples
        if (!nome || !email || !mensagem) {
            return res.status(400).json({ erro: "Todos os campos são obrigatórios!" });
        }

        // Prepara o novo contacto
        const novoContato = new Contato({
            nome,
            email,
            mensagem
        });

        // Guarda na base de dados
        await novoContato.save();

        // Responde ao site com sucesso
        res.status(201).json({ sucesso: true, mensagem: "Mensagem recebida com sucesso pela LF Software & Infra!" });

    } catch (error) {
        console.error("Erro ao guardar contacto:", error);
        res.status(500).json({ erro: "Erro interno no servidor." });
    }
};