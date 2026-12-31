import { Schema, models, model } from "mongoose";

const UserSchema = new Schema(
  {
    name: {
      type: String,
      trim: true,
      default: "",
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    emailVerifiedAt: Date,
    verificationDigest: { type: String, select: false },
    verificationExpires: { type: Date, select: false },
    password: {
      type: String,
      required: false,
    },
    image: {
      type: String,
      default: "",
    },
    provider: {
      type: String,
      default: "credentials",
    },
    plan: {
      type: String,
      enum: ["free", "pro", "ultimate"],
      default: "free",
    },
    aiUsageCount: {
      type: Number,
      default: 0,
    },
    // Stripe Payment Metadata
    stripeCustomerId: { type: String, default: null, index: { sparse: true } },
    stripeSubscriptionId: { type: String, default: null, index: { sparse: true } },
    stripePriceId: { type: String, default: null },
    stripeCurrentPeriodEnd: { type: Date, default: null },
    // Razorpay Payment Metadata
    razorpayCustomerId: { type: String, default: null },
    razorpaySubscriptionId: { type: String, default: null },
    razorpayOrderId: { type: String, default: null },
    razorpayPaymentId: { type: String, default: null, index: { unique: true, sparse: true } },
    // Connected Integrations
    connections: {
      google: { type: Boolean, default: false },
      outlook: { type: Boolean, default: false },
    },
    // User Workspace Preferences
    preferences: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

// Prevent compiling model query helper redefinition in hot-reloading development server
const User = models.User || model("User", UserSchema);

export default User;
