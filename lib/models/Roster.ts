import mongoose, { Schema, Document, Model } from "mongoose";

export interface IRoundWindow {
    round: number;
    opensAt: Date;
    closesAt: Date;
}

export interface IPolicy {
    monthlyMaxHours: number;
    minimumGuaranteeHours: number;
    rounds: Array<{ round: number; capHours: number }>;
    autoAssignEnabled: boolean;
    autoAssignAfterRound: number;
    assignmentOrder: "lowest_hours_first";
}

export interface IRoster extends Document {
    orgId: mongoose.Types.ObjectId;
    month: number;
    year: number;
    timezone: string;
    status: "draft" | "booking" | "locked";
    currentRound: number;
    roundWindows: IRoundWindow[];
    policy: IPolicy;
    createdAt: Date;
}

const RoundWindowSchema = new Schema<IRoundWindow>(
    {
        round: { type: Number, required: true },
        opensAt: { type: Date, required: true },
        closesAt: { type: Date, required: true },
    },
    { _id: false }
);

const PolicySchema = new Schema<IPolicy>(
    {
        monthlyMaxHours: { type: Number, default: 23 },
        minimumGuaranteeHours: { type: Number, default: 6 },
        rounds: {
            type: [
                {
                    round: Number,
                    capHours: Number,
                },
            ],
            default: [
                { round: 1, capHours: 6 },
                { round: 2, capHours: 12 },
                { round: 3, capHours: 18 },
                { round: 4, capHours: 23 },
            ],
        },
        autoAssignEnabled: { type: Boolean, default: true },
        autoAssignAfterRound: { type: Number, default: 1 },
        assignmentOrder: { type: String, default: "lowest_hours_first" },
    },
    { _id: false }
);

const RosterSchema = new Schema<IRoster>(
    {
        orgId: { type: Schema.Types.ObjectId, ref: "Organization", required: true },
        month: { type: Number, required: true, min: 1, max: 12 },
        year: { type: Number, required: true },
        timezone: { type: String, default: "Africa/Johannesburg" },
        status: { type: String, enum: ["draft", "booking", "locked"], default: "draft" },
        currentRound: { type: Number, default: 1, min: 1, max: 4 },
        roundWindows: { type: [RoundWindowSchema], default: [] },
        policy: { type: PolicySchema, default: () => ({}) },
    },
    { timestamps: { createdAt: true, updatedAt: false } }
);

RosterSchema.index({ orgId: 1, year: 1, month: 1 }, { unique: true });

export const Roster: Model<IRoster> =
    mongoose.models.Roster || mongoose.model<IRoster>("Roster", RosterSchema);
