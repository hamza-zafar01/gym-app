import mongoose from 'mongoose'

const exerciseSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    sets: { type: Number, required: true },
    reps: { type: Number, required: true },
    weightKg: { type: Number, default: 0 },
  },
  { _id: false },
)

const schema = new mongoose.Schema(
  {
    clientId: { type: String, required: true, unique: true },
    day: { type: String, required: true },
    name: { type: String, required: true },
    muscle: { type: String, required: true },
    exercises: { type: [exerciseSchema], default: [] },
    seq: { type: Number, required: true, index: true },
  },
  { versionKey: false, timestamps: false },
)

export const Plan = mongoose.models.Plan ?? mongoose.model('Plan', schema)
