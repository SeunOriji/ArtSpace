import { clerkMiddleware } from "@clerk/nextjs/server";

// Makes the Clerk session available to pages, layouts and server actions. Access
// checks live with the data they protect: see lib/auth.ts (requireSignIn,
// enforceArea) and the auth() check at the top of each server action.
export default clerkMiddleware({ signInUrl: "/sign-in", signUpUrl: "/sign-up" });

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
