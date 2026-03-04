import mongoose, { Schema, Document, Model } from "mongoose";

export interface IAdminUser extends Document {
    orgId: mongoose.Types.ObjectId;
    email: string;
    passwordHash: string;
    createdAt: Date;
}

const AdminUserSchema = new Schema<IAdminUser>(
    {
        orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        passwordHash: { type: String, required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

export const AdminUser: Model<IAdminUser> =
    mongoose.models.AdminUser || mongoose.model<IAdminUser>("AdminUser", AdminUserSchema);
