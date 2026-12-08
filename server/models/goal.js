import mongoose from 'mongoose'

// Timestamps stay as the client's ISO strings so responses keep today's shape.
const schema = new mongoose.Schema(
  {
    clientId: { type: String, required: true, unique: true },
    type: { type: String, required: true },
    target: { type: Number, required: true },
    exercise: { type: String, default: '' },
    baselineKg: { type: Number, default: null },
    completed: { type: Boolean, default: false },
    completedAt: { type: String, default: null },
    createdAt: { type: String, default: '' },
    seq: { type: Number, required: true, index: true },
  },
  { versionKey: false, timestamps: false },
)

export const Goal = mongoose.models.Goal ?? mongoose.model('Goal', schema)
