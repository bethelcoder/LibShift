import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAdminSession extends Document {
    adminId: mongoose.Types.ObjectId;
    sessionToken: string;
    expiresAt: Date;
    createdAt: Date;
}

const AdminSessionSchema = new Schema<IAdminSession>(
    {
        adminId: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
        sessionToken: { type: String, required: true, unique: true },
        expiresAt: { type: Date, required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

AdminSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AdminSession: Model<IAdminSession> =
    mongoose.models.AdminSession || mongoose.model<IAdminSession>("AdminSession", AdminSessionSchema);
