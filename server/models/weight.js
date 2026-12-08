import mongoose from 'mongoose'

const entrySchema = new mongoose.Schema(
  {
    clientId: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    weightKg: { type: Number, required: true },
    seq: { type: Number, required: true, index: true },
  },
  { versionKey: false, timestamps: false },
)

// Singleton: starting/target weight (null = not set).
const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    startingKg: { type: Number, default: null },
    targetKg: { type: Number, default: null },
  },
  { versionKey: false, timestamps: false },
)

export const WeightEntry = mongoose.models.WeightEntry ?? mongoose.model('WeightEntry', entrySchema)
export const WeightSettings = mongoose.models.WeightSettings ?? mongoose.model('WeightSettings', settingsSchema)
