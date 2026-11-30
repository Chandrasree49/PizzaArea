
import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";

const mongoUri = (process.env.DB_URI || process.env.MONGODB_URI || "").trim();
const client = new MongoClient(mongoUri);
client.connect().catch(() => {});
const db = client.db("pizza-area");

const resolvedBaseURL =
  process.env.BETTER_AUTH_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : undefined);

export const auth = betterAuth({
  baseURL: resolvedBaseURL,
  trustedOrigins: [
    "http://localhost:3000",
    "https://pizza-area-swart.vercel.app",
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL.trim()] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ],
  database: mongodbAdapter(db),

  user: {
    modelName: "users",
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "customer",
        input: true,
      },
      businessName: {
        type: "string",
        required: false,
        defaultValue: "",
        input: true,
      },
      isBlocked: {
        type: "boolean",
        required: false,
        defaultValue: false,
      },
      subscriptionPlan: {
        type: "string",
        required: false,
        defaultValue: "free",
      },
      subscriptionExpiresAt: {
        type: "date",
        required: false,
      },
    },
  },

  databaseHooks: {
    user: {
      create: {
        before: async (user, ctx) => {
          const cookieHeader = ctx?.headers?.get("cookie") || "";
          const roleMatch = cookieHeader.match(/(?:^|;\s*)signup_role=(vendor|customer)(?:;|$)/);
          const requestedRole = user.role === "vendor" ? "vendor" : roleMatch?.[1] || "customer";
          const safeRole = requestedRole === "vendor" ? "vendor" : "customer";
          return {
            data: {
              ...user,
              role: safeRole,
              businessName:
                safeRole === "vendor"
                  ? user.businessName || `${user.name || "Partner"}'s Pizzeria`
                  : "",
              isBlocked: false,
              subscriptionPlan: "free",
            },
          };
        },
      },
    },
  },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
  },

  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
    },
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },

  plugins: [
    jwt()
  ],

  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60 * 60 * 24 * 7, 
    },
  },
});