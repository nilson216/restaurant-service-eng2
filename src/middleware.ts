import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

// O webhook do Stripe é chamado pelo servidor do Stripe, sem sessão do Clerk.
// A autenticidade é validada na própria rota pela assinatura (stripe-signature).
const isPublicRoute = createRouteMatcher([
  "/",
  "/login(.*)",
  "/register(.*)",
  "/api/webhooks/stripe(.*)",
]);

export default clerkMiddleware(async (auth, req) => {
  // Proteger todas as rotas exceto as públicas
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
