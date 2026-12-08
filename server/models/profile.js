import mongoose from 'mongoose'

// Singleton: one document, key 'main'.
const schema = new mongoose.Schema(
  { key: { type: String, default: 'main', unique: true }, name: { type: String, default: '' } },
  { versionKey: false, timestamps: false },
)

export const Profile = mongoose.models.Profile ?? mongoose.model('Profile', schema)
