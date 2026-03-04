import mongoose, { Schema, Document, Model } from "mongoose";

export type SlotTag = "E1" | "E2" | "U1" | "U2" | "S1" | "S2" | "S3";

export interface ISlot extends Document {
    rosterId: mongoose.Types.ObjectId;
    date: string; // "YYYY-MM-DD"
    startTime: string; // "HH:MM"
    endTime: string; // "HH:MM"
    durationMinutes: number;
    capacity: number;
    tag: SlotTag;
    releaseRound: number;
    isClosed: boolean;
    createdAt: Date;
}

const SlotSchema = new Schema<ISlot>(
    {
        rosterId: { type: Schema.Types.ObjectId, ref: "Roster", required: true },
        date: { type: String, required: true }, // YYYY-MM-DD
        startTime: { type: String, required: true },
        endTime: { type: String, required: true },
        durationMinutes: { type: Number, required: true },
        capacity: { type: Number, default: 2 },
        tag: { type: String, enum: ["E1", "E2", "U1", "U2", "S1", "S2", "S3"], required: true },
        releaseRound: { type: Number, required: true, min: 1, max: 4 },
        isClosed: { type: Boolean, default: false },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

SlotSchema.index({ rosterId: 1, date: 1, startTime: 1, tag: 1 }, { unique: true });
SlotSchema.index({ rosterId: 1, date: 1 });
SlotSchema.index({ rosterId: 1, releaseRound: 1 });

export const Slot: Model<ISlot> =
    mongoose.models.Slot || mongoose.model<ISlot>("Slot", SlotSchema);
