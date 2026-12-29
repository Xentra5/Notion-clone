import mongoose, { Schema, Document } from "mongoose";

export interface IAgentSettings extends Document {
  userId: string;
  allowPageChanges: boolean;
  allowCalendarChanges: boolean;
  allowEventDeletion: boolean;
  allowMemoryWrites: boolean;
}

const AgentSettingsSchema = new Schema<IAgentSettings>(
  {
    userId: { type: String, required: true, unique: true, index: true },
    allowPageChanges: { type: Boolean, default: false },
    allowCalendarChanges: { type: Boolean, default: false },
    allowEventDeletion: { type: Boolean, default: false },
    allowMemoryWrites: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const AgentSettings = mongoose.models.AgentSettings || mongoose.model<IAgentSettings>("AgentSettings", AgentSettingsSchema);
export default AgentSettings;
