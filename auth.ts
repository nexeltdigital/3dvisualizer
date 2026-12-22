import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { control as db } from "./lib/tenant";
import { verify } from "./lib/password";
import { limited } from "./lib/rate";
export const { handlers, auth } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 8 * 3600 },
  callbacks: {
    jwt({ token, user }) {
      if (user) token.version = (user as { version?: number }).version;
      return token;
    },
    session({ session, token }) {
      return {
        ...session,
        version: token.version,
        user: { ...session.user, id: token.sub! },
      };
    },
  },
  events: {
    async signOut(event) {
      if ("token" in event && event.token?.sub)
        await db.platformEvent.create({
          data: {
            actorId: event.token.sub,
            action: "Logout",
            detail: "Identity",
          },
        });
    },
  },
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      authorize: async (c, req) => {
        if (
          limited(req.headers, "login", 8) ||
          typeof c.email !== "string" ||
          typeof c.password !== "string" ||
          c.password.length > 256
        )
          return null;
        const user = await db.user.findUnique({
          where: { email: c.email.toLowerCase() },
        });
        if (!user?.active || !verify(c.password, user.hash)) return null;
        await db.platformEvent.create({
          data: { actorId: user.id, action: "Login", detail: "Identity" },
        });
        return { version: user.sessionVersion, id: user.id, email: user.email };
      },
    }),
  ],
});
export async function staff() {
  const session = await auth();
  const version = (session as { version?: number } | null)?.version;
  if (!session?.user?.id || typeof version !== "number") return null;
  return db.user.findFirst({
    where: { id: session.user.id, active: true, sessionVersion: version },
    select: { id: true, email: true, platformRole: true },
  });
}
