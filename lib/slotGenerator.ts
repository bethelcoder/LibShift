import { Slot } from "@/lib/models/Slot";
import { connectDB } from "@/lib/db";
import mongoose from "mongoose";

interface SlotTemplate {
    tag: "E1" | "E2" | "U1" | "U2" | "S1" | "S2" | "S3";
    startTime: string;
    endTime: string;
    durationMinutes: number;
    releaseRound: number;
    capacity: number;
}

const WEEKDAY_TEMPLATES: SlotTemplate[] = [
    { tag: "E1", startTime: "17:00", endTime: "20:00", durationMinutes: 180, releaseRound: 1, capacity: 2 },
    { tag: "E2", startTime: "20:00", endTime: "23:00", durationMinutes: 180, releaseRound: 2, capacity: 2 },
];

const SUNDAY_TEMPLATES: SlotTemplate[] = [
    { tag: "U1", startTime: "14:00", endTime: "17:00", durationMinutes: 180, releaseRound: 1, capacity: 2 },
    { tag: "U2", startTime: "17:00", endTime: "20:00", durationMinutes: 180, releaseRound: 2, capacity: 2 },
];

const SATURDAY_TEMPLATES: SlotTemplate[] = [
    { tag: "S1", startTime: "08:30", endTime: "11:30", durationMinutes: 180, releaseRound: 3, capacity: 2 },
    { tag: "S2", startTime: "11:30", endTime: "14:30", durationMinutes: 180, releaseRound: 3, capacity: 2 },
    { tag: "S3", startTime: "14:30", endTime: "17:00", durationMinutes: 150, releaseRound: 3, capacity: 2 },
];

/**
 * Formats a date as YYYY-MM-DD using local components (no timezone shifting).
 */
function toDateString(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
}

/**
 * Generate slots for a given roster month/year. 
 * closedDates: array of "YYYY-MM-DD" strings for public holidays / closures.
 * For closed dates, slots are generated with isClosed=true.
 * 
 * @returns count of slots generated
 */
export async function generateSlots(
    rosterId: string,
    year: number,
    month: number,
    closedDates: string[] = []
): Promise<number> {
    await connectDB();

    const closedSet = new Set(closedDates);
    const rosterObjId = new mongoose.Types.ObjectId(rosterId);

    // Delete any existing slots for this roster first
    await Slot.deleteMany({ rosterId: rosterObjId });

    const slotsToInsert: Array<{
        rosterId: mongoose.Types.ObjectId;
        date: string;
        startTime: string;
        endTime: string;
        durationMinutes: number;
        capacity: number;
        tag: string;
        releaseRound: number;
        isClosed: boolean;
    }> = [];

    // Iterate every day of the month
    const daysInMonth = new Date(year, month, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month - 1, day);
        const dateStr = toDateString(date);
        const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
        const isClosed = closedSet.has(dateStr);

        let templates: SlotTemplate[] = [];

        if (dayOfWeek === 0) {
            // Sunday
            templates = SUNDAY_TEMPLATES;
        } else if (dayOfWeek === 6) {
            // Saturday
            templates = SATURDAY_TEMPLATES;
        } else {
            // Weekday Mon-Fri
            templates = WEEKDAY_TEMPLATES;
        }

        for (const tmpl of templates) {
            slotsToInsert.push({
                rosterId: rosterObjId,
                date: dateStr,
                startTime: tmpl.startTime,
                endTime: tmpl.endTime,
                durationMinutes: tmpl.durationMinutes,
                capacity: tmpl.capacity,
                tag: tmpl.tag,
                releaseRound: tmpl.releaseRound,
                isClosed,
            });
        }
    }

    if (slotsToInsert.length > 0) {
        await Slot.insertMany(slotsToInsert, { ordered: false });
    }

    return slotsToInsert.length;
}
