const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const UsuarioSchema = new mongoose.Schema({
    nome: { 
        type: String, 
        required: [true, 'O nome é obrigatório'], 
        trim: true 
    },
    email: { 
        type: String, 
        required: [true, 'O email é obrigatório'], 
        unique: true, 
        trim: true,
        lowercase: true 
    },
    senha: { 
        type: String, 
        required: [true, 'A senha é obrigatória'] 
    }
}, {
    timestamps: true // Cria os campos createdAt e updatedAt automaticamente
});

// Middleware que executa ANTES de salvar no banco
UsuarioSchema.pre('save', async function() {
    if (!this.isModified('senha')) return;
    this.senha = await bcrypt.hash(this.senha, 10);
});

// Opcional: Adicionar um método para facilitar a verificação da senha no login futuramente
UsuarioSchema.methods.compararSenha = async function(senhaFornecida) {
    return await bcrypt.compare(senhaFornecida, this.senha);
};

module.exports = mongoose.model('Usuario', UsuarioSchema);