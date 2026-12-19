/** UUIDs, so a later merge-import never collides with existing records. */
export const newId = (): string => crypto.randomUUID()
