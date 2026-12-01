// --- START OF FILE Mensagem.js ---
const mongoose = require('mongoose');

const MensagemSchema = new mongoose.Schema({
    usuarioId: { type: mongoose.Schema.Types.ObjectId, ref: "Usuario", required: true, index: true },
    role: String, 
    parts: [{ text: String }], 
    imagemUrl: { type: String, default: null }, // 👈 NOVO CAMPO: Guarda o link do Cloudinary!
    dataHora: { type: Date, default: Date.now } 
});

MensagemSchema.index({ usuarioId: 1, dataHora: -1 });

const Mensagem = mongoose.model('Mensagem', MensagemSchema);
module.exports = Mensagem;