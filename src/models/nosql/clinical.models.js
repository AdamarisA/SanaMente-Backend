const { mongoose } = require('../../config/db.mongo');

const evolutionSchema = new mongoose.Schema({
  pacienteId: { type: String, required: true, index: true },
  fecha: { type: Date, default: Date.now, index: true },
  nivelAnsiedad: { type: Number, min: 0, max: 10 },
  medicamentos: [{ nombre: String, dosis: String, frecuencia: String }],
  notasTerapia: String,
  crisis: { ocurrio: Boolean, descripcion: String, acciones: String },
  camposExtra: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true, strict: false });

const recordSchema = new mongoose.Schema({
  pacienteId: { type: String, required: true, unique: true, index: true },
  antecedentes: mongoose.Schema.Types.Mixed,
  diagnostico: String,
  alergias: [String],
  camposExtra: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true, strict: false });

const ClinicalRecord = mongoose.models.ClinicalRecord || mongoose.model('ClinicalRecord', recordSchema);
const EvolutionLog = mongoose.models.EvolutionLog || mongoose.model('EvolutionLog', evolutionSchema);

module.exports = { ClinicalRecord, EvolutionLog };
