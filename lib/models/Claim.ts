import mongoose, { Schema, Document, Model } from "mongoose";

export interface IClaim extends Document {
    rosterId: mongoose.Types.ObjectId;
    slotId: mongoose.Types.ObjectId;
    assistantId: mongoose.Types.ObjectId;
    source: "USER" | "AUTO_ASSIGN";
    createdAt: Date;
}

const ClaimSchema = new Schema<IClaim>(
    {
        rosterId: { type: Schema.Types.ObjectId, ref: "Roster", required: true },
        slotId: { type: Schema.Types.ObjectId, ref: "Slot", required: true },
        assistantId: { type: Schema.Types.ObjectId, ref: "Assistant", required: true },
        source: { type: String, enum: ["USER", "AUTO_ASSIGN"], default: "USER" },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

// Prevent duplicate claims: one assistant per slot
ClaimSchema.index({ slotId: 1, assistantId: 1 }, { unique: true });
ClaimSchema.index({ rosterId: 1, assistantId: 1 });
ClaimSchema.index({ slotId: 1 }); // For capacity count lookups

export const Claim: Model<IClaim> =
    mongoose.models.Claim || mongoose.model<IClaim>("Claim", ClaimSchema);
