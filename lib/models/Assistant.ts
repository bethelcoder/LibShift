import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAssistant extends Document {
    orgId: mongoose.Types.ObjectId;
    name: string;
    email?: string;
    inviteToken: string;
    isActive: boolean;
    createdAt: Date;
}

const AssistantSchema = new Schema<IAssistant>(
    {
        orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
        name: { type: String, required: true, trim: true },
        email: { type: String, lowercase: true, trim: true, sparse: true },
        inviteToken: { type: String, required: true, unique: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

export const Assistant: Model<IAssistant> =
    mongoose.models.Assistant || mongoose.model<IAssistant>("Assistant", AssistantSchema);
