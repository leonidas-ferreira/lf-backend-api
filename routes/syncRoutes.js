const express = require('express');
const crypto = require('crypto');
const mongoose = require('mongoose');
const router = express.Router();

const ENTIDADES_VALIDAS = new Set([
    'CONFIG',
    'PRODUTO',
    'CAIXA_SESSAO',
    'CAIXA_MOVIMENTACAO',
    'PEDIDO',
    'PEDIDO_CANCELADO'
]);

function validarAuth(req, res, next) {
    const tokenEsperado = process.env.LF_SYNC_API_KEY;
    if (!tokenEsperado) return next();

    const auth = req.headers.authorization || '';
    const esperado = `Bearer ${tokenEsperado}`;
    const bufAuth = Buffer.from(auth, 'utf8');
    const bufEsp = Buffer.from(esperado, 'utf8');

    if (bufAuth.length !== bufEsp.length || !crypto.timingSafeEqual(bufAuth, bufEsp)) {
        return res.status(401).json({ ok: false, erro: 'Não autorizado.' });
    }
    return next();
}

function isPlainObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function limparPayload(payload) {
    const copia = { ...payload };
    delete copia._id;
    delete copia.uuid;
    delete copia.criado_em;
    return copia;
}

function normalizarLojaId(lojaId, payload) {
    if (typeof lojaId === 'string' && lojaId.trim()) {
        return lojaId.trim();
    }
    if (typeof payload.loja_id === 'string' && payload.loja_id.trim()) {
        return payload.loja_id.trim();
    }
    return null;
}

function montarFiltroEntidade(entidadeUuid, lojaId) {
    if (lojaId) {
        return { uuid: entidadeUuid, loja_id: lojaId };
    }
    return { uuid: entidadeUuid };
}

router.post('/sync/eventos', validarAuth, async (req, res) => {
    const db = mongoose.connection.db;
    if (!db) {
        return res.status(503).json({ ok: false, erro: 'Banco ainda não conectado.' });
    }

    const idempotencyKey = req.header('X-Idempotency-Key');
    const {
        event_id,
        entidade,
        entidade_uuid,
        operacao,
        payload,
        criado_em,
        loja_id
    } = req.body || {};

    const eventId = event_id || idempotencyKey;
    if (!eventId || !entidade || !entidade_uuid || !operacao || !isPlainObject(payload)) {
        return res.status(400).json({ ok: false, erro: 'Campos obrigatórios ausentes ou inválidos.' });
    }
    if (idempotencyKey && event_id && idempotencyKey !== event_id) {
        return res.status(400).json({ ok: false, erro: 'X-Idempotency-Key diverge de event_id.' });
    }
    if (!ENTIDADES_VALIDAS.has(entidade)) {
        return res.status(422).json({ ok: false, erro: `Entidade não suportada: ${entidade}` });
    }

    const lojaIdFinal = normalizarLojaId(loja_id, payload);
    const filtro = montarFiltroEntidade(entidade_uuid, lojaIdFinal);
    const dadosLimpos = limparPayload(payload);
    const agora = new Date();

    const colEventos = db.collection('sync_eventos_processados');

    // 1. Deduplicação por event_id
    const jaExiste = await colEventos.findOne({ event_id: eventId }, { projection: { _id: 1 } });
    if (jaExiste) {
        return res.status(200).json({ ok: true, event_id: eventId, duplicado: true });
    }

    try {
        // 2. Aplica mutação idempotente
        switch (entidade) {
            case 'CONFIG':
                await db.collection('pdv_configs').updateOne(
                    filtro,
                    {
                        $set: {
                            ...dadosLimpos,
                            uuid: entidade_uuid,
                            ...(lojaIdFinal ? { loja_id: lojaIdFinal } : {}),
                            atualizado_em: agora
                        },
                        $setOnInsert: { criado_em: criado_em || agora }
                    },
                    { upsert: true }
                );
                break;

            case 'PRODUTO':
                if (operacao === 'DELETE') {
                    await db.collection('pdv_produtos').updateOne(
                        filtro,
                        {
                            $set: {
                                ativo: 0,
                                removido_em: agora,
                                atualizado_em: agora,
                                ...(lojaIdFinal ? { loja_id: lojaIdFinal } : {})
                            },
                            $setOnInsert: { uuid: entidade_uuid, criado_em: criado_em || agora }
                        },
                        { upsert: true }
                    );
                } else {
                    await db.collection('pdv_produtos').updateOne(
                        filtro,
                        {
                            $set: {
                                ...dadosLimpos,
                                uuid: entidade_uuid,
                                ...(lojaIdFinal ? { loja_id: lojaIdFinal } : {}),
                                atualizado_em: agora
                            },
                            $setOnInsert: { criado_em: criado_em || agora }
                        },
                        { upsert: true }
                    );
                }
                break;

            case 'CAIXA_SESSAO':
                await db.collection('pdv_caixas').updateOne(
                    filtro,
                    {
                        $set: {
                            ...dadosLimpos,
                            uuid: entidade_uuid,
                            ...(lojaIdFinal ? { loja_id: lojaIdFinal } : {}),
                            atualizado_em: agora
                        },
                        $setOnInsert: { criado_em: criado_em || agora }
                    },
                    { upsert: true }
                );
                break;

            case 'CAIXA_MOVIMENTACAO':
                await db.collection('pdv_caixa_movimentos').updateOne(
                    filtro,
                    {
                        $set: {
                            ...dadosLimpos,
                            uuid: entidade_uuid,
                            ...(lojaIdFinal ? { loja_id: lojaIdFinal } : {}),
                            atualizado_em: agora
                        },
                        $setOnInsert: { criado_em: criado_em || agora }
                    },
                    { upsert: true }
                );
                break;

            case 'PEDIDO':
                await db.collection('pdv_pedidos').updateOne(
                    filtro,
                    {
                        $set: {
                            ...dadosLimpos,
                            uuid: entidade_uuid,
                            ...(lojaIdFinal ? { loja_id: lojaIdFinal } : {}),
                            atualizado_em: agora
                        },
                        $setOnInsert: { criado_em: criado_em || agora }
                    },
                    { upsert: true }
                );
                break;

            case 'PEDIDO_CANCELADO':
                await db.collection('pdv_pedidos').updateOne(
                    filtro,
                    {
                        $set: {
                            ...dadosLimpos,
                            uuid: entidade_uuid,
                            ...(lojaIdFinal ? { loja_id: lojaIdFinal } : {}),
                            status: 'CANCELADO',
                            cancelado_em: agora,
                            atualizado_em: agora
                        },
                        $setOnInsert: { criado_em: criado_em || agora }
                    },
                    { upsert: true }
                );
                break;
        }

        // 3. Registra recibo de idempotência
        await colEventos.insertOne({
            event_id: eventId,
            entidade,
            entidade_uuid,
            loja_id: lojaIdFinal,
            operacao,
            criado_em: criado_em || null,
            processado_em: agora
        });

        console.log('[sync/eventos]', {
            event_id: eventId,
            entidade,
            entidade_uuid,
            loja_id: lojaIdFinal,
            operacao
        });

        return res.status(201).json({ ok: true, event_id: eventId, duplicado: false });
    } catch (err) {
        if (err && err.code === 11000) {
            return res.status(200).json({ ok: true, event_id: eventId, duplicado: true });
        }
        console.error('[sync/eventos]', err);
        return res.status(500).json({ ok: false, erro: 'Falha interna ao processar evento.' });
    }
});

module.exports = router;