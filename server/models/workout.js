import mongoose from 'mongoose'

const exerciseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    sets: { type: Number, required: true },
    reps: { type: Number, required: true },
    weightKg: { type: Number, required: true },
  },
  { _id: false },
)

// createdAt/updatedAt are the client's ISO strings (kept as sent, so shapes match localStorage).
const schema = new mongoose.Schema(
  {
    clientId: { type: String, required: true, unique: true },
    date: { type: String, required: true, index: true },
    name: { type: String, required: true },
    exercises: { type: [exerciseSchema], default: [] },
    notes: { type: String, default: '' },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
    seq: { type: Number, required: true, index: true },
  },
  { versionKey: false, timestamps: false },
)

export const Workout = mongoose.models.Workout ?? mongoose.model('Workout', schema)
