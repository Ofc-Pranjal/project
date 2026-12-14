import mongoose from "mongoose";

export const APPLICATION_TYPES = ["internship", "full-time", "contract"];
export const APPLICATION_STATUSES = [
  "wishlist",
  "applied",
  "oa",
  "interview",
  "offer",
  "rejected",
  "ghosted",
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    company: {
      type: String,
      required: [true, "Company is required"],
      trim: true,
      maxlength: [100, "Company must be at most 100 characters"],
    },
    role: {
      type: String,
      required: [true, "Role is required"],
      trim: true,
      maxlength: [100, "Role must be at most 100 characters"],
    },
    type: {
      type: String,
      enum: APPLICATION_TYPES,
      default: "internship",
    },
    location: {
      type: String,
      trim: true,
    },
    source: {
      type: String,
      trim: true,
    },
    jobUrl: {
      type: String,
      trim: true,
      validate: {
        validator: (value) => {
          if (!value) return true;
          try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "Please provide a valid URL",
      },
    },
    salary: {
      type: Number,
      min: [0, "Salary cannot be negative"],
    },
    status: {
      type: String,
      enum: APPLICATION_STATUSES,
      default: "applied",
    },
    appliedDate: {
      type: Date,
    },
    followUpDate: {
      type: Date,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [2000, "Notes must be at most 2000 characters"],
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  { timestamps: true }
);

applicationSchema.index({ user: 1, status: 1 });

// Record status changes — including the initial status on create.
// Mongoose 9: async hook, no next callback.
applicationSchema.pre("save", async function () {
  const isNewStatus = this.isNew;
  const statusChanged = this.isModified("status");

  if (isNewStatus || statusChanged) {
    const last = this.statusHistory[this.statusHistory.length - 1];
    if (last && last.status === this.status) return;
    this.statusHistory.push({ status: this.status, changedAt: new Date() });
  }
});

export default mongoose.models.Application ||
  mongoose.model("Application", applicationSchema);
