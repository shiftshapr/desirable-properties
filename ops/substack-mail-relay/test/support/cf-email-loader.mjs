// Node loader hook: resolve `cloudflare:email` to a stub so index.js runs under node --test.
export async function resolve(specifier, context, next) {
  if (specifier === 'cloudflare:email') return { url: new URL('./cf-email-stub.mjs', import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
}
