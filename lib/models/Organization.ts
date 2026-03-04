import mongoose, { Schema, Document, Model } from "mongoose";

export interface IOrganization extends Document {
    name: string;
    createdByAdminId: mongoose.Types.ObjectId;
    createdAt: Date;
}

const OrganizationSchema = new Schema<IOrganization>(
    {
        name: { type: String, required: true, trim: true },
        createdByAdminId: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

export const Organization: Model<IOrganization> =
    mongoose.models.Organization || mongoose.model<IOrganization>("Organization", OrganizationSchema);
