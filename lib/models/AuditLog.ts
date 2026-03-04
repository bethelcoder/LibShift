import mongoose, { Schema, Document, Model } from "mongoose";

export type ActorType = "ADMIN" | "ASSISTANT" | "SYSTEM";

export interface IAuditLog extends Document {
    orgId: mongoose.Types.ObjectId;
    rosterId?: mongoose.Types.ObjectId;
    actorType: ActorType;
    actorId?: mongoose.Types.ObjectId;
    action: string;
    meta: Record<string, unknown>;
    createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
    {
        orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
        rosterId: { type: Schema.Types.ObjectId, ref: "Roster" },
        actorType: { type: String, enum: ["ADMIN", "ASSISTANT", "SYSTEM"], required: true },
        actorId: { type: Schema.Types.ObjectId },
        action: { type: String, required: true },
        meta: { type: Schema.Types.Mixed, default: {} },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

AuditLogSchema.index({ orgId: 1, createdAt: -1 });
AuditLogSchema.index({ rosterId: 1, createdAt: -1 });

export const AuditLog: Model<IAuditLog> =
    mongoose.models.AuditLog || mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
