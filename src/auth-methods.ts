export const authMethods = {
  google: Boolean(process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim()),
  email: Boolean(process.env.AUTH_RESEND_KEY?.trim()),
};
