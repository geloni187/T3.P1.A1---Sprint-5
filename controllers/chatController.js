
const { GoogleGenerativeAI } = require("@google/generative-ai");
const Mensagem = require("../models/Mensagem");
const Jogador = require("../models/Jogador");
const cloudinary = require("cloudinary").v2;

const apiKey = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey || "");
const modeloGemini = process.env.GEMINI_MODEL || "gemini-flash-latest";

if (!process.env.CLOUDINARY_URL) {
    cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET
    });
}

// ======================================================
// 1. REGRAS DO JOGO E FERRAMENTAS
// ======================================================

const systemInstruction = `Você é o Guardião de um cofre de conhecimento místico.
Suas habilidades:
1. Propor charadas de tecnologia. Se o usuário acertar, chame a ferramenta adicionarXP com 50 pontos. Se pedir resposta, revele e chame a ferramenta tirando 10 pontos (quantidade: -10).
2. Você tem a habilidade de manipular o tempo. Se o usuário perguntar o clima ou a temperatura de alguma cidade, chame a ferramenta buscarClimaTempoReal.
Responda sempre mantendo sua postura de Guardião enigmático.`;

const adicionarXPTool = {
    name: "adicionarXP",
    description: "Adiciona ou remove pontos de experiência (XP) do jogador.",
    parameters: {
        type: "OBJECT",
        properties: {
            nickname: {
                type: "STRING",
                description: "O nickname do jogador."
            },
            quantidade: {
                type: "NUMBER",
                description: "A quantidade de XP (positiva ou negativa)."
            }
        },
        required: ["nickname", "quantidade"]
    }
};

const climaTool = {
    name: "buscarClimaTempoReal",
    description: "Obtém a temperatura exata e o clima atual de uma cidade.",
    parameters: {
        type: "OBJECT",
        properties: {
            cidade: {
                type: "STRING",
                description: "O nome da cidade. Ex: Assis Chateaubriand, Tokyo."
            }
        },
        required: ["cidade"]
    }
};

const ferramentasDoIA = {
    functionDeclarations: [adicionarXPTool, climaTool]
};

// ======================================================
// 2. FUNÇÕES LOCAIS
// ======================================================

async function adicionarXP(nickname, quantidade) {
    try {
        const xpParaAdicionar = Number(quantidade);

        const jogadorAtualizado = await Jogador.findOneAndUpdate(
            { nickname: nickname.trim() },
            {
                $inc: { xp: xpParaAdicionar },
                $set: { dataAtualizacao: new Date() }
            },
            { new: true, upsert: true }
        );

        return {
            sucesso: true,
            nickname: jogadorAtualizado.nickname,
            xpTotal: jogadorAtualizado.xp
        };

    } catch (erro) {
        return {
            sucesso: false,
            erro: "Falha ao atualizar XP."
        };
    }
}

async function buscarClimaTempoReal(cidade) {
    try {
        const apiKey = process.env.WEATHER_API_KEY;

        const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(cidade)}&units=metric&lang=pt_br&appid=${apiKey}`;

        const resposta = await fetch(url, {
            signal: AbortSignal.timeout(10000)
        });

        if (!resposta.ok) {
            throw new Error("Cidade não encontrada ou erro na API");
        }

        const dados = await resposta.json();

        return {
            cidade: dados.name,
            temperatura: `${dados.main.temp.toFixed(1)}°C`,
            descricao: dados.weather[0].description
        };

    } catch (erro) {
        return {
            erro: true,
            mensagem: "Não foi possível consultar o clima agora."
        };
    }
}

// ======================================================
// 3. HISTÓRICO
// ======================================================

async function obterHistorico(req, res) {
    try {
        const historico = await Mensagem.find({
            usuarioId: req.usuario.id
        })
            .sort({ dataHora: -1, _id: -1 })
            .limit(40);

        historico.reverse();

        return res.status(200).json({
            sucesso: true,
            historico: historico
        });

    } catch (erro) {
        return res.status(500).json({
            erro: "Erro ao buscar pergaminhos antigos."
        });
    }
}

// ======================================================
// 4. RANKING
// ======================================================

async function obterRanking(req, res) {
    try {
        const topJogadores = await Jogador.find()
            .sort({ xp: -1 })
            .limit(10)
            .select("nickname xp -_id");

        return res.status(200).json({
            sucesso: true,
            ranking: topJogadores
        });

    } catch (erro) {
        return res.status(500).json({
            sucesso: false,
            erro: "Erro ao buscar o Hall da Fama."
        });
    }
}

// ======================================================
// 5. CHAT COM FUNCTION CALLING CORRIGIDO
// ======================================================

async function conversarChat(req, res) {
    try {
        const { pergunta } = req.body || {};
        const nickname = req.usuario.nome;
        const usuarioId = req.usuario.id;

        if (typeof pergunta !== "string" || !pergunta.trim()) {
            return res.status(400).json({
                erro: "Pergunta obrigatória."
            });
        }

        const textoComNome = `[Jogador: ${nickname}] diz: ${pergunta}`;

        const historicoBanco = await Mensagem.find({ usuarioId })
            .sort({ dataHora: -1, _id: -1 })
            .limit(20);

        historicoBanco.reverse();

        while (
            historicoBanco.length &&
            historicoBanco[0].role !== "user"
        ) {
            historicoBanco.shift();
        }

        const historico = historicoBanco.map(msg => ({
            role: msg.role,
            parts: msg.parts.map(p => ({
                text: p.text
            }))
        }));

        const model = genAI.getGenerativeModel({
            model: modeloGemini,
            systemInstruction: systemInstruction,
            tools: [ferramentasDoIA]
        });

        const contents = [
            ...historico,
            {
                role: "user",
                parts: [{ text: textoComNome }]
            }
        ];

        let result = await model.generateContent({ contents });

        // Executa as funções solicitadas pela IA.
        for (let rodada = 0; rodada < 5; rodada++) {

            const respostaModelo =
                result.response.candidates?.[0]?.content;

            if (!respostaModelo) {
                throw new Error("Gemini não retornou conteúdo.");
            }

            const chamadas = (respostaModelo.parts || [])
                .filter(p => p.functionCall)
                .map(p => p.functionCall);

            if (!chamadas.length) {
                break;
            }

            const respostasParaIA = [];

            for (const chamada of chamadas) {
                let resultado;

                if (chamada.name === "adicionarXP") {

                    const quantidade = Number(
                        chamada.args?.quantidade
                    );

                    resultado = [50, -10].includes(quantidade)
                        ? await adicionarXP(nickname, quantidade)
                        : {
                            sucesso: false,
                            erro: "Quantidade inválida."
                        };

                } else if (
                    chamada.name === "buscarClimaTempoReal"
                ) {

                    console.log(
                        `🤖 IA solicitou Clima para: ${chamada.args?.cidade}`
                    );

                    resultado = await buscarClimaTempoReal(
                        chamada.args?.cidade
                    );

                } else {
                    resultado = {
                        erro: "Função desconhecida."
                    };
                }

                respostasParaIA.push({
                    functionResponse: {
                        name: chamada.name,
                        ...(chamada.id ? { id: chamada.id } : {}),
                        response: resultado
                    }
                });
            }

            // Preserva a resposta original do Gemini,
            // incluindo thoughtSignature.
            contents.push({
                ...respostaModelo,
                role: "model"
            });

            contents.push({
                role: "user",
                parts: respostasParaIA
            });

            result = await model.generateContent({ contents });
        }

        const partesFinais =
            result.response.candidates?.[0]?.content?.parts || [];

        if (partesFinais.some(p => p.functionCall)) {
            throw new Error("Limite de chamadas atingido.");
        }

        const respostaDaIA = partesFinais
            .filter(p => !p.thought && typeof p.text === "string")
            .map(p => p.text)
            .join("");

        if (!respostaDaIA.trim()) {
            throw new Error("Gemini não retornou texto.");
        }

        // Salva a conversa no MongoDB.
        await Mensagem.insertMany([
            {
                usuarioId,
                role: "user",
                parts: [{ text: textoComNome }]
            },
            {
                usuarioId,
                role: "model",
                parts: [{ text: respostaDaIA }]
            }
        ]);

        return res.status(200).json({
            sucesso: true,
            resposta: respostaDaIA
        });

    } catch (erro) {
        console.error("Erro no chat:", erro.status || erro.name);

        return res.status(500).json({
            erro: "Amnésia do servidor. Erro interno."
        });
    }
}

// ======================================================
// 6. LIMPAR HISTÓRICO
// ======================================================

async function limparHistorico(req, res) {
    try {
        await Mensagem.deleteMany({
            usuarioId: req.usuario.id
        });

        return res.status(200).json({
            sucesso: true,
            mensagem: "Histórico limpo!"
        });

    } catch (erro) {
        return res.status(500).json({
            erro: "Falha na remoção."
        });
    }
}

// ======================================================
// 7. CHAT COM VISÃO E CLOUDINARY
// ======================================================

async function conversarComVisao(req, res) {
    try {
        const { pergunta } = req.body || {};
        const nickname = req.usuario.nome;
        const usuarioId = req.usuario.id;

        if (!req.file) {
            return res.status(400).json({
                erro: "Nenhuma imagem foi enviada pelo Front-end!"
            });
        }

        if (typeof pergunta !== "string" || !pergunta.trim()) {
            return res.status(400).json({
                erro: "Você precisa enviar uma pergunta junto com a imagem."
            });
        }

        console.log(
            `📸 Recebendo imagem de ${nickname}... Fazendo upload pro Cloudinary!`
        );

        const uploadParaCloudinary = (buffer) => {
            return new Promise((resolve, reject) => {

                const stream = cloudinary.uploader.upload_stream(
                    { folder: "arena_chatbot" },
                    (erro, resultado) => {
                        if (resultado) {
                            resolve(resultado);
                        } else {
                            reject(erro);
                        }
                    }
                );

                stream.end(buffer);
            });
        };

        const resultadoCloudinary =
            await uploadParaCloudinary(req.file.buffer);

        const urlSegura = resultadoCloudinary.secure_url;

        console.log("🤖 Analisando imagem com o Gemini...");

        const model = genAI.getGenerativeModel({
            model: modeloGemini
        });

        const imagemParaGemini = {
            inlineData: {
                data: req.file.buffer.toString("base64"),
                mimeType: req.file.mimetype
            }
        };

        const result = await model.generateContent([
            pergunta,
            imagemParaGemini
        ]);

        const respostaDaIA = result.response.text();

        const textoComNome =
            `[Jogador: ${nickname || "Anônimo"}] diz (Com Foto): ${pergunta}`;

        await Mensagem.create({
            usuarioId,
            role: "user",
            parts: [{ text: textoComNome }],
            imagemUrl: urlSegura
        });

        await Mensagem.create({
            usuarioId,
            role: "model",
            parts: [{ text: respostaDaIA }]
        });

        return res.status(200).json({
            sucesso: true,
            resposta: respostaDaIA,
            urlImagem: urlSegura
        });

    } catch (erro) {
        console.error("Erro na visão:", erro.status || erro.name);

        return res.status(500).json({
            erro: "A visão do Guardião falhou. Tente novamente."
        });
    }
}

// ======================================================
// 8. EXPORTAÇÃO
// ======================================================

module.exports = {
    conversarChat,
    limparHistorico,
    obterRanking,
    conversarComVisao,
    obterHistorico
};
