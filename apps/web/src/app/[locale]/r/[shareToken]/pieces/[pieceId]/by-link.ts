/** A client has a link instead of a session: see proxy.ts. */
export const byLink = (shareToken: string) => ({
  authorization: `Share ${shareToken}`,
});
