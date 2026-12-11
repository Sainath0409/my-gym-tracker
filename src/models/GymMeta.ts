import mongoose, { Schema, type Document, type Model } from "mongoose";

export interface IGymMeta extends Document {
  key: string;
  value: boolean;
}

const GymMetaSchema = new Schema<IGymMeta>(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const GymMeta: Model<IGymMeta> =
  mongoose.models.GymMeta || mongoose.model<IGymMeta>("GymMeta", GymMetaSchema);
